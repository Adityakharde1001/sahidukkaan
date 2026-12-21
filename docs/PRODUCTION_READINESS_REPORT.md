# SahiDukkaan — Production Readiness Report

## 1. Verified Local Production Stack
The SahiDukkaan platform runs locally on compiled production artifacts backed by PostgreSQL 17:
- **PostgreSQL 17**: Running on `localhost:5432` (`sahidukkaan` dev & `sahidukkaan_test` test DBs, migrations & priority category taxonomy synced).
- **Backend API (`@sahidukkaan/api`)**: Compiled `apps/api/dist/server.js` serving port `4000` with verified `@sahidukkaan/database` CommonJS/ESM build (`dist/index.js`). Live `/health` (`200 ok`), `/api/categories` (`200`, 9 groups), `/api/businesses`, `/api/offers` verified.
- **Web Frontend (`@sahidukkaan/web`)**: Production Next.js `15.5.23` build (`24/24` routes) serving port `3000` connected to `http://localhost:4000`. All `53` application routes and local brand/category photographic assets verified HTTP `200`.

## 2. Exact Commands to Build & Start Locally
```powershell
# 1. Start PostgreSQL 17 (if not running)
& 'C:\Program Files\PostgreSQL\17\bin\postgres.exe' -D 'C:\Program Files\PostgreSQL\17\data'

# 2. Build database, API, and frontend packages
npm run build -w @sahidukkaan/database
npm run build -w @sahidukkaan/api
npm run build -w @sahidukkaan/web

# 3. Launch production servers (two terminals / background processes)
npm run start -w @sahidukkaan/api    # http://localhost:4000
npm run start -w @sahidukkaan/web    # http://localhost:3000
```

## 3. Checklist Before Public Internet Deployment
1. Configure managed S3/R2 storage environment variables (`S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL`) for durable multi-server media persistence.
2. Rotate `JWT_SECRET` and configure production database SSL (`DATABASE_URL`) in secret manager.
3. Update `CORS_ORIGIN` and `NEXT_PUBLIC_API_URL` to HTTPS production origins behind TLS reverse proxy.
4. Integrate a licensed Indian payment gateway (Razorpay / Cashfree) and webhook verifier before activating online prepaid checkouts.
5. Schedule automated PostgreSQL daily backups (`pg_dump` / managed cloud snapshots) and attach centralized log aggregation.
