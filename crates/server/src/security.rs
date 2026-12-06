#![allow(dead_code)]
use aes_gcm::{
    Aes256Gcm,
    aead::{Aead, KeyInit},
};
use rand::RngCore;
use sha2::{Digest, Sha256};

fn derived_key() -> [u8; 32] {
    let secret = std::env::var("APP_SECRET")
        .or_else(|_| std::env::var("SESSION_SECRET"))
        .unwrap_or_else(|_| "change-me-set-APP_SECRET-in-dotenv".to_string());
    let mut h = Sha256::new();
    h.update(b"rust-portfolio-aes256-v1:");
    h.update(secret.as_bytes());
    h.finalize().into()
}

pub fn encrypt_secret(plain: &str) -> Result<String, String> {
    let key = derived_key();
    let cipher = Aes256Gcm::new_from_slice(&key).map_err(|e| e.to_string())?;
    let mut nonce_bytes = [0u8; 12];
    rand::thread_rng().fill_bytes(&mut nonce_bytes);
    let ct = cipher
        .encrypt((&nonce_bytes).into(), plain.as_bytes())
        .map_err(|e| e.to_string())?;
    Ok(format!(
        "enc:v1:{}:{}",
        hex::encode(nonce_bytes),
        hex::encode(ct)
    ))
}

pub fn decrypt_secret(stored: &str) -> Result<String, String> {
    let Some(rest) = stored.strip_prefix("enc:v1:") else {
        return Ok(stored.to_string());
    };
    let (n_hex, c_hex) = rest.split_once(':').ok_or("Malformed ciphertext")?;
    let nonce_vec = hex::decode(n_hex).map_err(|e| e.to_string())?;
    let nonce_arr: [u8; 12] = nonce_vec
        .try_into()
        .map_err(|_| "Invalid nonce".to_string())?;
    let ct = hex::decode(c_hex).map_err(|e| e.to_string())?;
    let key = derived_key();
    let cipher = Aes256Gcm::new_from_slice(&key).map_err(|e| e.to_string())?;
    let pt = cipher
        .decrypt((&nonce_arr).into(), ct.as_ref())
        .map_err(|_| "Decryption failed — check APP_SECRET".to_string())?;
    String::from_utf8(pt).map_err(|e| e.to_string())
}

pub fn generate_6digit_code() -> String {
    let mut b = [0u8; 4];
    rand::thread_rng().fill_bytes(&mut b);
    let n = u32::from_le_bytes(b) % 1_000_000;
    format!("{:06}", n)
}

pub async fn send_verification_email(to_email: &str, code: &str) -> Result<(), String> {
    use lettre::{
        AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor, message::header::ContentType,
        transport::smtp::authentication::Credentials,
    };
    let host = std::env::var("SMTP_HOST").map_err(|_| "SMTP_HOST not set in .env".to_string())?;
    let port: u16 = std::env::var("SMTP_PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(587);
    let user = std::env::var("SMTP_USER").unwrap_or_default();
    let pass = std::env::var("SMTP_PASS").unwrap_or_default();
    let from = std::env::var("SMTP_FROM").unwrap_or_else(|_| user.clone());

    let email = Message::builder()
        .from(from.parse().map_err(|_| "Invalid SMTP_FROM".to_string())?)
        .to(to_email
            .parse()
            .map_err(|_| "Invalid recipient email".to_string())?)
        .subject("Your Portfolio Tracker Verification Code")
        .header(ContentType::TEXT_PLAIN)
        .body(format!(
            "Your verification code is: {}

This code expires in 10 minutes.",
            code
        ))
        .map_err(|e| e.to_string())?;

    let mut builder = AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&host)
        .map_err(|e| e.to_string())?
        .port(port);
    if !user.is_empty() {
        builder = builder.credentials(Credentials::new(user, pass));
    }
    builder
        .build()
        .send(email)
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn generate_admin_claim_token() -> String {
    use rand::RngCore;
    let mut bytes = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut bytes);
    bytes.iter().map(|b| format!("{:02x}", b)).collect()
}

pub async fn send_admin_claim_email(to_email: &str, claim_url: &str) -> Result<(), String> {
    use lettre::{
        AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor, message::header::ContentType,
        transport::smtp::authentication::Credentials,
    };
    let host = std::env::var("SMTP_HOST").map_err(|_| "SMTP_HOST not set".to_string())?;
    if host.trim().is_empty() {
        return Err("SMTP_HOST empty".to_string());
    }
    let port: u16 = std::env::var("SMTP_PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(587);
    let user = std::env::var("SMTP_USER").unwrap_or_default();
    let pass = std::env::var("SMTP_PASS").unwrap_or_default();
    let from = std::env::var("SMTP_FROM").unwrap_or_else(|_| user.clone());
    let email = Message::builder()
        .from(from.parse().map_err(|_| "Invalid SMTP_FROM".to_string())?)
        .to(to_email.parse().map_err(|_| "Invalid recipient".to_string())?)
        .subject("One-Time Administrator Access Link (Expires in 15 Minutes)")
        .header(ContentType::TEXT_PLAIN)
        .body(format!("Open this single-use link within 15 minutes to claim Administrator access:\n\n{}\n\nIf you did not start the server, ignore this message.", claim_url))
        .map_err(|e| e.to_string())?;
    let mut builder = AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(&host)
        .map_err(|e| e.to_string())?
        .port(port);
    if !user.is_empty() {
        builder = builder.credentials(Credentials::new(user, pass));
    }
    builder
        .build()
        .send(email)
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(serde::Serialize)]
struct AppleClientClaims<'a> {
    iss: &'a str,
    iat: usize,
    exp: usize,
    aud: &'a str,
    sub: &'a str,
}

#[derive(serde::Deserialize)]
pub struct AppleIdClaims {
    pub sub: String,
    pub email: Option<String>,
}

#[derive(serde::Deserialize)]
struct AppleJwk {
    kid: String,
    n: String,
    e: String,
}

#[derive(serde::Deserialize)]
struct AppleJwks {
    keys: Vec<AppleJwk>,
}

pub fn build_apple_client_secret(
    team_id: &str,
    client_id: &str,
    key_id: &str,
    private_key_pem: &str,
) -> Result<String, String> {
    use jsonwebtoken::{Algorithm, EncodingKey, Header, encode};
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_secs() as usize;
    let mut header = Header::new(Algorithm::ES256);
    header.kid = Some(key_id.trim().to_string());
    let claims = AppleClientClaims {
        iss: team_id.trim(),
        iat: now,
        exp: now + 300,
        aud: "https://appleid.apple.com",
        sub: client_id.trim(),
    };
    let normalized_pem = private_key_pem.trim().replace("\\n", "\n");
    let key = EncodingKey::from_ec_pem(normalized_pem.as_bytes())
        .map_err(|e| format!("Invalid Apple .p8 EC private key: {}", e))?;
    encode(&header, &claims, &key).map_err(|e| format!("Apple JWT sign error: {}", e))
}

pub async fn verify_apple_id_token(
    client: &reqwest::Client,
    id_token: &str,
    expected_client_id: &str,
) -> Result<AppleIdClaims, String> {
    use jsonwebtoken::{Algorithm, DecodingKey, Validation, decode, decode_header};
    let hdr =
        decode_header(id_token).map_err(|e| format!("Invalid Apple id_token header: {}", e))?;
    let kid = hdr
        .kid
        .ok_or_else(|| "Missing kid in Apple id_token".to_string())?;
    let jwks_url = format!(
        "https://{}/auth/keys",
        ["appleid", "apple", "com"].join(".")
    );
    let jwks: AppleJwks = client
        .get(&jwks_url)
        .send()
        .await
        .map_err(|e| format!("Failed to fetch Apple JWKS: {}", e))?
        .json()
        .await
        .map_err(|e| format!("Invalid Apple JWKS payload: {}", e))?;
    let jwk = jwks
        .keys
        .into_iter()
        .find(|k| k.kid == kid)
        .ok_or_else(|| "Matching Apple public key not found".to_string())?;
    let dkey = DecodingKey::from_rsa_components(&jwk.n, &jwk.e)
        .map_err(|e| format!("Invalid Apple RSA key: {}", e))?;
    let mut val = Validation::new(Algorithm::RS256);
    val.set_audience(&[expected_client_id.trim()]);
    val.set_issuer(&["https://appleid.apple.com"]);
    let data = decode::<AppleIdClaims>(id_token, &dkey, &val)
        .map_err(|e| format!("Apple id_token verification failed: {}", e))?;
    Ok(data.claims)
}
