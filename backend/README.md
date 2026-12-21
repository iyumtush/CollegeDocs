# CollegeDocs Backend (Java + Spring Boot + JPA + Hibernate)

Modular monolith Spring Boot 3.5.0 backend compatible with the **existing Prisma PostgreSQL schema** (`"User"` and `"Request"` tables with exact quoted camelCase column names and `String` UUID IDs).

## Structure
- `config/`: `DataSourceConfig` (parses `postgresql://` `DATABASE_URL` or `DB_URL`/`DB_USERNAME`/`DB_PASSWORD`), `SecurityConfig`, `AppProperties`
- `security/`: `JwtService`, `JwtAuthFilter`, `AuthenticatedUser`
- `auth/`: `UserEntity`, `UserRepository`, `AuthDtos`, `AuthService`, `AuthController`
- `request/`: `RequestEntity`, `RequestRepository`, `RequestDtos`, `RequestService`, `RequestController`
- `certificate/`: `CertificateService` (OpenPDF + ZXing A4 KDKCE certificate PDF + QR code using classpath assets `assets/logo.png`, `assets/signature_stamp.png`, `assets/msdsign.png`)
- `storage/`: `CloudinaryService`, `UploadController`
- `notification/`: `BrevoEmailService`
- `support/`: `SupportRequestDto`, `SupportController`
- `stats/`: `StatsController` (`GET /`, `GET /api/stats`)
- `common/`: `Constants`, `ApiException`, `GlobalExceptionHandler`

## Commands
- `mvn test` — runs unit tests (DB URL parser, JWT roundtrip, OpenPDF+QR generation, DTO mapping)
- `mvn spring-boot:run` — starts server on `PORT` (default `4000`)

## Existing Database Compatibility
- Uses `PhysicalNamingStrategyStandardImpl` and `hibernate.globally_quoted_identifiers=true` so Hibernate maps cleanly to Prisma's `"User"` and `"Request"` tables.
- Defaults to `JPA_DDL_AUTO=validate` so existing tables/data are never dropped or altered.
- BCrypt matches Node `bcrypt` hashes (`$2b$10$...`).
