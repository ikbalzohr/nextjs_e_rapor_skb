# E-Rapor SKB Buol

Source mentah aplikasi E-Rapor SKB Buol berbasis Next.js 16.2.6 dan TypeScript.

## Menjalankan di VS Code

1. Ekstrak ZIP dan buka folder ini di VS Code.
2. Salin `.env.example` menjadi `.env.local`.
3. Isi `GOOGLE_DRIVE_DB_URL` dan `GOOGLE_DRIVE_DB_API_KEY` dengan nilai environment Production Anda.
4. Jalankan:

```bash
npm install
npm run dev
```

Kemudian buka `http://localhost:3000`.

## Pemeriksaan Production

- Next.js: 16.2.6
- React: 19.2.6
- TypeScript: 5.9.3
- Build lokal: berhasil
- Deployment sumber utama: `dpl_47oNimCukG45ebCsPLDom94BhcEM`
- Deployment Production lapisan terbaru: `dpl_FbtYTqCAi2Wiruv7ohjArmYSnV6Z`

Mekanisme akses Wali Kelas berada pada:

- `db/homeroom-access.ts`
- `app/api/auth/login/route.ts`
- `app/api/auth/session/route.ts`
- `app/erapor-client.tsx`
- `app/portal-client.tsx`

File `.env.local`, folder `node_modules`, dan `.next` tidak dimasukkan ke dalam arsip.
