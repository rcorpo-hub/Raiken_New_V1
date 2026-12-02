# Raikan Corporation website and owner workspace

Next.js application with a public website and an authenticated owner/staff dashboard. Supabase provides the hosted database, authentication and private document storage. Vercel hosts the application.

```powershell
git clone --branch main https://github.com/rcorpo-hub/Raiken_New_V1.git
cd Raiken_New_V1
pnpm install --frozen-lockfile
```

Start with the [setup guide](docs/owner-workspace/SETUP.md) and [deployment handover](docs/owner-workspace/DEPLOYMENT-HANDOVER.md). The fourteen SQL migrations and setup scripts are deployment source, not disposable test data. The hosted schema contains 50 application tables. Provision the first owner account last, after Auth and application configuration.

The retired local Docker database, synthetic integration fixtures, browser test scripts and automatic Docker launcher have been removed. Docker is not required to develop against hosted Supabase. Keep hosted credentials and the encryption key private; never commit environment files or regenerate a key used by saved answers.

```powershell
pnpm test:answers
pnpm typecheck
pnpm build
```

The remaining answer-rendering test runs entirely in memory. It does not create database records. See [verification and remaining acceptance work](docs/owner-workspace/VERIFICATION.md), [submission review](docs/owner-workspace/SUBMISSION-REVIEW.md), [conveyancing setup](docs/owner-workspace/CONVEYANCING.md), and [legacy migration](docs/owner-workspace/LEGACY-MIGRATION.md).

Hosted schema, initial website content/forms and private buckets have been verified. Auth configuration, the first owner account, Vercel environment configuration and live Information/blog publishing acceptance remain. Appointment requests do not reserve calendar availability. Upload scanning, submission delivery, legal/retention approval and any legacy import remain separate launch work.
