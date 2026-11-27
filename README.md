# KingLotto — แดชบอร์ดวิเคราะห์สถิติสลากกินแบ่งรัฐบาลไทยและหวยลาวพัฒนา

KingLotto คือเว็บแอปพลิเคชันสำหรับจัดเก็บ ตรวจสอบ และวิเคราะห์ข้อมูลสถิติย้อนหลังของ **สลากกินแบ่งรัฐบาลไทย (GLO)** และ **หวยลาวพัฒนา** โดยใช้ข้อมูลจริงจาก API ทางการและแหล่งข้อมูลสาธารณะ พร้อมระบบจำลองกลยุทธ์ย้อนหลัง (Backtesting) และเครื่องมือสุ่มตัวเลขตามน้ำหนักสถิติ

> **ข้อจำกัดความรับผิดชอบ:** ข้อมูลและสถิติทั้งหมดคำนวณจากผลการออกรางวัลในอดีตเพื่อการศึกษาและวิเคราะห์เชิงสถิติเท่านั้น ไม่ใช่การพยากรณ์หรือรับประกันผลรางวัลในอนาคต

---

## ฟีเจอร์หลัก

- **แดชบอร์ดภาพรวม (`/`)** — สรุปผลรางวัลล่าสุด จำนวนงวดที่จัดเก็บ ความถี่ตัวเลข 0–9 การทดสอบ Chi-Square ($\chi^2$) สัดส่วนเลขคู่/คี่ และ Heatmap เลขท้าย 2 ตัว (00–99)
- **ประวัติผลรางวัล (`/history`)** — ค้นหาและกรองผลรางวัลย้อนหลังตามประเภทหวย ช่วงวันที่ และส่งออกข้อมูลเป็น CSV หรือ JSON
- **วิเคราะห์ความถี่ (`/frequency`)** — ความถี่ของตัวเลขแต่ละหลักและแต่ละคู่เลข พร้อมค่าเบี่ยงเบนจากค่าคาดหวัง
- **เลขร้อน / เลขเย็น (`/hot-cold`)** — วิเคราะห์ตัวเลขที่ออกบ่อย (Hot) และออกน้อย (Cold) ในช่วงงวดที่กำหนด พร้อมค่า Z-score
- **เลขที่ยังไม่มา (`/missing`)** — ตรวจสอบระยะห่างงวดล่าสุดที่ตัวเลขแต่ละตัวไม่ออกรางวัล (Gap Analysis)
- **สัดส่วนคู่ / คี่ และสูง / ต่ำ (`/odd-even`)** — วิเคราะห์การกระจายตัวของเลขคู่-คี่ และเลขสูง-ต่ำในแต่ละหลัก
- **รูปแบบตัวเลข (`/patterns`)** — ตรวจจับรูปแบบเลขเบิ้ล เลขตอง เลขเรียง และผลรวมตัวเลข
- **วิเคราะห์ตามปฏิทิน (`/calendar`)** — เปรียบเทียบสถิติแยกตามวันในสัปดาห์และเดือนที่ออกรางวัล
- **เปรียบเทียบหวยไทย vs หวยลาว (`/comparison`)** — เปรียบเทียบการกระจายตัวและความถี่ของรางวัลเลขท้าย 2 ตัวและ 3 ตัวระหว่างหวยไทยและหวยลาว
- **จำลองกลยุทธ์ย้อนหลัง (`/backtest`)** — ทดสอบกลยุทธ์การเลือกเลขแบบ Walk-forward (เช่น Hot, Cold, Overdue, Uniform Random) เทียบกับอัตราการถูกรางวัลคาดหวังตามทฤษฎี พร้อมบันทึกผลการทดสอบลงฐานข้อมูล
- **สุ่มตัวเลขเชิงสถิติ (`/generator`)** — สุ่มชุดตัวเลขแบบกำหนด Seed ได้ (Deterministic PRNG) ตามกลยุทธ์ที่เลือก
- **สุขภาพข้อมูลและการซิงก์ (`/data-health`)** — ตรวจสอบสถานะการซิงก์ ประวัติการดึงข้อมูล ความขัดแย้งของข้อมูล (Data Conflicts) และช่องว่างของงวดรางวัล

---

## เทคโนโลยีที่ใช้ (Tech Stack)

- **Framework:** Next.js 16 (App Router, React 19, TypeScript)
- **Styling & UI:** Tailwind CSS v4, Radix UI, Lucide Icons, `next-themes` (Dark/Light Mode)
- **Charts:** Recharts
- **Database & ORM:** Neon PostgreSQL + Drizzle ORM (`pg`)
- **Validation & Testing:** Zod, Vitest

---

## โครงสร้างโปรเจกต์

```text
KingLotto/
├── drizzle/                  # ไฟล์ SQL Migration ของ Drizzle
├── scripts/                  # สคริปต์จัดการฐานข้อมูลและซิงก์ข้อมูล
│   ├── migrate.ts            # รัน Database Migration
│   ├── seed.ts               # เพิ่มข้อมูลเริ่มต้น (ประเภทหวยและแหล่งข้อมูล)
│   ├── sync.ts               # ดึงข้อมูลผลรางวัลล่าสุดจาก API
│   └── import.ts             # นำเข้าข้อมูลย้อนหลังจาก API หรือไฟล์ CSV/JSON
└── src/
    ├── app/                  # หน้าเว็บ (App Router) และ API Routes (/api/*)
    ├── components/           # UI Components, กราฟ Recharts และ Layout
    ├── db/                   # Drizzle Schema และการเชื่อมต่อ PostgreSQL
    └── lib/
        ├── analytics/        # อัลกอริทึมคำนวณสถิติ, Backtest และ PRNG Generator
        ├── api/              # Zod Schemas, Auth, Rate Limit และ Response Helpers
        ├── providers/        # ตัวดึงข้อมูลจาก GLO Official และแหล่งข้อมูลสาธารณะ
        └── sync/             # ระบบจัดการข้อมูลซ้ำ ล็อกข้อมูลทางการ และบันทึก Conflict
```

---

## การติดตั้งและเริ่มต้นใช้งาน

### 1. ความต้องการของระบบ
- **Node.js** `>= 20.9.0`
- **pnpm** `>= 10` (โปรเจกต์ตั้งค่า `pnpm@12.23.0`)
- ฐานข้อมูล **PostgreSQL** (แนะนำ [Neon](https://neon.tech))

### 2. ติดตั้งแพ็กเกจ

```bash
pnpm install
```

### 3. ตั้งค่าตัวแปรสภาพแวดล้อม (Environment Variables)

คัดลอกไฟล์ `.env.example` ไปยัง `.env` และระบุค่าการเชื่อมต่อฐานข้อมูล:

```bash
cp .env.example .env
```

ตัวแปรใน `.env`:
- `DATABASE_URL` *(จำเป็น)* — Connection string ของ PostgreSQL (แบบ Pooled)
- `DIRECT_URL` *(ตัวเลือก)* — Connection string แบบ Direct สำหรับรัน Migration
- `CRON_SECRET` *(จำเป็นใน Production)* — รหัสลับสำหรับเรียก `POST /api/sync`
- `NEXT_PUBLIC_SITE_URL` *(ตัวเลือก)* — URL ของเว็บไซต์ (ค่าเริ่มต้น `http://localhost:3000`)

### 4. เตรียมฐานข้อมูลและข้อมูลเริ่มต้น

```bash
# สร้างตารางในฐานข้อมูลตาม Migration
pnpm db:migrate

# เพิ่มข้อมูลประเภทหวย (ไทย/ลาว) และแหล่งข้อมูลเริ่มต้น
pnpm db:seed

# ซิงก์ผลรางวัลล่าสุดจากผู้ให้บริการข้อมูล
pnpm data:sync
```

### 5. รันเซิร์ฟเวอร์สำหรับพัฒนา

```bash
pnpm dev
```

เปิดเบราว์เซอร์ไปที่ `http://localhost:3000`

---

## คำสั่งจัดการข้อมูลและสคริปต์ (CLI Scripts)

| คำสั่ง | คำอธิบาย |
| :--- | :--- |
| `pnpm dev` | รันเซิร์ฟเวอร์พัฒนา (`next dev`) |
| `pnpm build` | บิลด์โปรเจกต์สำหรับ Production |
| `pnpm start` | รันเซิร์ฟเวอร์ Production |
| `pnpm lint` | ตรวจสอบโค้ดด้วย ESLint |
| `pnpm typecheck` | ตรวจสอบชนิดข้อมูล TypeScript (`tsc --noEmit`) |
| `pnpm test` | รันชุดทดสอบทั้งหมดด้วย Vitest |
| `pnpm db:generate` | สร้างไฟล์ Migration จาก Schema ที่แก้ไข |
| `pnpm db:migrate` | รัน Migration เข้าสู่ฐานข้อมูล |
| `pnpm db:seed` | เพิ่มข้อมูลเริ่มต้น (`lottery_types`, `data_sources`) |
| `pnpm db:studio` | เปิด Drizzle Studio เพื่อดูข้อมูลในฐานข้อมูล |
| `pnpm data:sync` | ซิงก์ผลรางวัลล่าสุดทั้งหวยไทยและหวยลาว |
| `pnpm data:import` | นำเข้าผลรางวัลย้อนหลังจาก API หรือไฟล์ `.csv` / `.json` |

### ตัวอย่างการนำเข้าข้อมูลย้อนหลัง (`data:import`)

```bash
# ดึงข้อมูลหวยไทยย้อนหลังจากผู้ให้บริการตามช่วงวันที่
pnpm data:import -- --lottery thai-government --from 2024-01-01 --to 2024-12-31

# นำเข้าข้อมูลจากไฟล์ CSV หรือ JSON ที่ตรวจสอบแล้ว
pnpm data:import -- --file ./data/history.csv
pnpm data:import -- --file ./data/history.json --lottery lao-lottery
```

---

## API Endpoints

- `GET /api/results` — ดึงรายการผลรางวัลย้อนหลังตามตัวกรอง
- `GET /api/results/export` — ส่งออกข้อมูลผลรางวัลเป็นไฟล์ `CSV` หรือ `JSON`
- `GET /api/analytics` — ดึงผลลัพธ์การคำนวณสถิติตามประเภทหวยและรางวัล
- `POST /api/backtest` — รันการจำลองกลยุทธ์ย้อนหลังและบันทึกผลลัพธ์
- `POST /api/generate` — สุ่มชุดตัวเลขตามกลยุทธ์และ Seed ที่ระบุ
- `POST /api/sync` — สั่งซิงก์ข้อมูลผลรางวัล (ต้องส่ง Header `Authorization: Bearer <CRON_SECRET>`)
- `GET /api/health` — ตรวจสอบสถานะฐานข้อมูลและสถานะการซิงก์ล่าสุด
