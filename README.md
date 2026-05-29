# Opex House Proxy

Proxy server for the Opex House scanner. Bypasses CORS restrictions to scrape Jobillico, Guichet Emplois and Indeed.

## Endpoints

- `GET /` — Health check
- `GET /jobillico?q=secrétaire médicale&ville=montreal`
- `GET /guichet?q=secrétaire médicale&province=QC`
- `GET /indeed?q=secrétaire médicale&l=Quebec, QC`

## Deploy on Railway

1. Push this repo to GitHub
2. Connect to Railway
3. Deploy — done
