# Umoyo Digital Shield

A community health intelligence platform for Zambia that connects citizens, clinics, schools, markets, traditional healers, and district officers into a unified digital health network. Built for low-bandwidth environments with offline-first PWA support.

---

## Features

### 7 Role-Based Portals
- **Community Member** — Symptom reporting, AI-assisted meal planning, family health tracking, find nearby care
- **School Coordinator** — Child health reports, nutrition alerts, outbreak notifications
- **Clinic Admin** — Medicine inventory, patient waiting list, staff management, area health reports
- **Market Vendor** — Food availability listings, daily price updates, nutrition impact tracking
- **Traditional Healer** — Patient records, remedy documentation, clinic collaboration
- **District Officer** — District-wide surveillance, outbreak alerts, institution oversight, communications
- **System Admin** — User management, institution management, system monitoring, announcements

### Elite Features
- Automated outbreak detection engine (threshold-based alerts)
- Nutrition engine with Zambian food database (15 local foods)
- Push notifications system with real-time bell indicator
- Offline-first PWA — works without internet, syncs when back online
- JWT authentication with role-based access control
- Audit logging for all critical actions
- Rate-limited login protection

---

## Tech Stack

| Layer       | Technology                                          |
|-------------|-----------------------------------------------------|
| Frontend    | React 19, Vite 8, Tailwind CSS 3, Lucide React      |
| Backend     | Node.js, Express 5                                  |
| Database    | SQLite3 (better-sqlite3, WAL mode)                  |
| Auth        | JWT (jsonwebtoken) + bcryptjs                       |
| PWA         | vite-plugin-pwa, Workbox                            |
| Charts      | Recharts                                            |
| HTTP Client | Axios                                               |

---

## Prerequisites

- **Node.js** v18 or higher (`node --version` to check)
- **Git** (`git --version` to check)
- A terminal (PowerShell, Command Prompt, or bash)

---

## Installation

```bash
# 1. Clone the repository
git clone https://github.com/YOUR_USERNAME/umoyo-digital-shield.git
cd umoyo-digital-shield

# 2. Install backend dependencies
cd backend
npm install

# 3. Create backend environment file
# Create a file named .env inside the backend/ folder with:
#   JWT_SECRET=umoyo_secret_key_2025
#   PORT=5000

# 4. Seed the database (creates test users + reference data)
node db/seed.js

# 5. Start the backend server
node server.js
# Server runs on http://localhost:5000

# 6. In a new terminal — install and start the frontend
cd ../frontend
npm install
npm run dev
# App runs on http://localhost:5173
```

---

## Test Accounts

All test accounts use password: **`umoyo2025`**

| Role               | Phone Number | Full Name                  |
|--------------------|--------------|----------------------------|
| Community Member   | 0970000001   | Test Community Member      |
| School Coordinator | 0970000002   | Test School Coordinator    |
| Clinic Admin       | 0970000003   | Test Clinic Admin          |
| Market Vendor      | 0970000004   | Test Market Vendor         |
| Traditional Healer | 0970000005   | Test Traditional Healer    |
| District Officer   | 0970000006   | Test District Officer      |
| System Admin       | 0970000007   | Admin                      |

All test users are located in **Lavushimanda district, Muchinga Province**.

---

## Project Structure

```
umoyo-digital-shield/
├── backend/
│   ├── db/
│   │   ├── schema.js        # Database initialization & table definitions
│   │   └── seed.js          # Test data seeder
│   ├── middleware/
│   │   └── auth.js          # JWT authentication & role authorization
│   ├── routes/
│   │   ├── auth.js          # Login & registration
│   │   ├── community.js     # Symptom reports, meal plans
│   │   ├── clinic.js        # Medicines, waiting list
│   │   ├── market.js        # Food listings, prices
│   │   ├── healer.js        # Traditional healer data
│   │   ├── district.js      # District reports & alerts
│   │   ├── admin.js         # User & system management
│   │   ├── notifications.js # Notification bell API
│   │   └── location.js      # Provinces & districts
│   ├── services/
│   │   ├── outbreakEngine.js   # Automated outbreak detection
│   │   └── nutritionEngine.js  # Meal plan generation
│   ├── utils/
│   │   └── audit.js         # Audit logging
│   ├── server.js            # Express app entry point
│   └── package.json
└── frontend/
    ├── public/
    │   ├── manifest.json    # PWA manifest
    │   └── icons/           # App icons
    ├── src/
    │   ├── components/
    │   │   └── Layout.jsx   # Navbar, notification bell, bottom nav
    │   ├── context/
    │   │   └── AuthContext.jsx
    │   ├── pages/
    │   │   ├── LoginPage.jsx
    │   │   ├── RegisterPage.jsx
    │   │   ├── WelcomeScreen.jsx
    │   │   └── dashboards/  # One folder per role
    │   ├── utils/
    │   │   └── api.js       # Axios + offline queue
    │   └── App.jsx
    └── package.json
```

---

## Environment Variables

Create `backend/.env` with the following:

```env
JWT_SECRET=umoyo_secret_key_2025
PORT=5000
```

> Change `JWT_SECRET` to a long random string in any non-development deployment.

---

## Moving to Another Computer

1. **Copy or clone** the project folder to the new machine.
2. **Re-run installation** — `node_modules` and the database are excluded from git:
   ```bash
   cd backend && npm install && node db/seed.js
   cd ../frontend && npm install
   ```
3. **Re-create `backend/.env`** with `JWT_SECRET` and `PORT` as shown above, then start both servers.

---

## License

MIT License — free to use, modify, and distribute.
