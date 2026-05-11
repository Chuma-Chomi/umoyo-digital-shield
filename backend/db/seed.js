const db = require("./schema");
const bcrypt = require("bcryptjs");

// ── WIPE (FK-safe order) ───────────────────────────────────
db.pragma("foreign_keys = OFF");
for (const tbl of [
  "medicine_stock_logs","institution_staff","waiting_lists",
  "sickness_reports","symptom_logs","food_availability",
  "meal_plans","family_members","notifications","audit_logs",
  "district_reports","outbreak_alerts","verification_status",
  "medicines","institutions","users","districts","provinces","nutrition_data",
]) {
  db.prepare(`DELETE FROM ${tbl}`).run();
}
db.exec(`DELETE FROM sqlite_sequence WHERE name IN (
  'medicine_stock_logs','institution_staff','waiting_lists',
  'sickness_reports','symptom_logs','food_availability',
  'meal_plans','family_members','notifications','audit_logs',
  'district_reports','outbreak_alerts','verification_status',
  'medicines','institutions','users','districts','provinces','nutrition_data'
)`);
db.pragma("foreign_keys = ON");

// ── PROVINCES ──────────────────────────────────────────────
const provinces = [
  { name: "Central",        code: "CTR" },
  { name: "Copperbelt",     code: "CPB" },
  { name: "Eastern",        code: "EST" },
  { name: "Luapula",        code: "LPL" },
  { name: "Lusaka",         code: "LSK" },
  { name: "Muchinga",       code: "MCH" },
  { name: "Northern",       code: "NTH" },
  { name: "North-Western",  code: "NWN" },
  { name: "Southern",       code: "STH" },
  { name: "Western",        code: "WST" },
];

const insertProvince = db.prepare("INSERT INTO provinces (name, code) VALUES (?, ?)");
provinces.forEach(p => insertProvince.run(p.name, p.code));

// ── DISTRICTS (all 116, verified against Wikipedia) ────────
const districts = {
  // 11 districts
  "Central": [
    "Chibombo","Chisamba","Chitambo","Kabwe","Kapiri Mposhi",
    "Luano","Mkushi","Mumbwa","Ngabwe","Serenje","Shibuyunji",
  ],
  // 10 districts
  "Copperbelt": [
    "Chililabombwe","Chingola","Kalulushi","Kitwe","Luanshya",
    "Lufwanyama","Masaiti","Mpongwe","Mufulira","Ndola",
  ],
  // 15 districts
  "Eastern": [
    "Chadiza","Chama","Chasefu","Chipangali","Chipata",
    "Kasenengwa","Katete","Lumezi","Lundazi","Lusangazi",
    "Mambwe","Nyimba","Petauke","Sinda","Vubwi",
  ],
  // 12 districts
  "Luapula": [
    "Chembe","Chiengi","Chifunabuli","Chipili","Kawambwa",
    "Lunga","Mansa","Milenge","Mwansabombwe","Mwense",
    "Nchelenge","Samfya",
  ],
  // 6 districts
  "Lusaka": [
    "Chilanga","Chongwe","Kafue","Luangwa","Lusaka","Rufunsa",
  ],
  // 8 districts
  "Muchinga": [
    "Chinsali","Isoka","Kanchibiya","Lavushimanda",
    "Mafinga","Mpika","Nakonde","Shiwangandu",
  ],
  // 12 districts
  "Northern": [
    "Chilubi","Kaputa","Kasama","Lunte","Lupososhi",
    "Luwingu","Mbala","Mporokoso","Mpulungu","Mungwi",
    "Nsama","Senga",
  ],
  // 11 districts
  "North-Western": [
    "Chavuma","Ikelenge","Kabompo","Kalumbila","Kasempa",
    "Manyinga","Mufumbwe","Mushindamo","Mwinilunga",
    "Solwezi","Zambezi",
  ],
  // 15 districts
  "Southern": [
    "Chikankata","Chirundu","Choma","Gwembe","Itezhi-Tezhi",
    "Kalomo","Kazungula","Livingstone","Mazabuka","Monze",
    "Namwala","Pemba","Siavonga","Sinazongwe","Zimba",
  ],
  // 16 districts
  "Western": [
    "Kalabo","Kaoma","Limulunga","Luampa","Lukulu",
    "Mitete","Mongu","Mulobezi","Mwandi","Nalolo",
    "Nkeyema","Senanga","Sesheke","Shangombo","Sikongo","Sioma",
  ],
};

const insertDistrict = db.prepare("INSERT INTO districts (province_id, name) VALUES (?, ?)");
const getProvince    = db.prepare("SELECT id FROM provinces WHERE name = ?");

Object.entries(districts).forEach(([prov, dists]) => {
  const province = getProvince.get(prov);
  if (province) dists.forEach(d => insertDistrict.run(province.id, d));
});

// ── NUTRITION DATA (Zambian foods) ─────────────────────────
const foods = [
  { food_name: "Nshima",         calories: 350, protein: 4,    carbs: 80, fats: 1,    vitamins: "B1,B3",      minerals: "Iron,Zinc" },
  { food_name: "Kapenta",        calories: 120, protein: 22,   carbs: 0,  fats: 4,    vitamins: "B12,D",      minerals: "Calcium,Phosphorus" },
  { food_name: "Rape Leaves",    calories: 30,  protein: 3,    carbs: 4,  fats: 0.5,  vitamins: "A,C,K",      minerals: "Iron,Calcium" },
  { food_name: "Sweet Potato",   calories: 86,  protein: 2,    carbs: 20, fats: 0,    vitamins: "A,C,B6",     minerals: "Potassium,Manganese" },
  { food_name: "Cassava",        calories: 160, protein: 1.4,  carbs: 38, fats: 0.3,  vitamins: "C,B6",       minerals: "Potassium,Magnesium" },
  { food_name: "Ground Nuts",    calories: 567, protein: 26,   carbs: 16, fats: 49,   vitamins: "E,B3,B9",    minerals: "Magnesium,Phosphorus" },
  { food_name: "Beans",          calories: 130, protein: 9,    carbs: 24, fats: 0.5,  vitamins: "B9,B1",      minerals: "Iron,Potassium" },
  { food_name: "Pumpkin Leaves", calories: 25,  protein: 3,    carbs: 3,  fats: 0.3,  vitamins: "A,C,B2",     minerals: "Iron,Calcium" },
  { food_name: "Soya Pieces",    calories: 190, protein: 18,   carbs: 14, fats: 7,    vitamins: "B1,B2",      minerals: "Iron,Calcium,Zinc" },
  { food_name: "Chicken",        calories: 165, protein: 31,   carbs: 0,  fats: 4,    vitamins: "B12,B6,D",   minerals: "Phosphorus,Selenium" },
  { food_name: "Tomatoes",       calories: 18,  protein: 1,    carbs: 4,  fats: 0.2,  vitamins: "C,A,K",      minerals: "Potassium,Manganese" },
  { food_name: "Onions",         calories: 40,  protein: 1,    carbs: 9,  fats: 0.1,  vitamins: "C,B6,B9",    minerals: "Potassium,Manganese" },
  { food_name: "Eggs",           calories: 155, protein: 13,   carbs: 1,  fats: 11,   vitamins: "B12,D,A",    minerals: "Selenium,Phosphorus" },
  { food_name: "Milk",           calories: 61,  protein: 3,    carbs: 5,  fats: 3,    vitamins: "B12,D,A",    minerals: "Calcium,Potassium" },
  { food_name: "Maize Meal",     calories: 370, protein: 9,    carbs: 76, fats: 4,    vitamins: "B1,B3,B6",   minerals: "Iron,Zinc,Magnesium" },
];

const insertFood = db.prepare(
  "INSERT INTO nutrition_data (food_name,calories,protein,carbs,fats,vitamins,minerals) VALUES (?,?,?,?,?,?,?)"
);
foods.forEach(f => insertFood.run(f.food_name, f.calories, f.protein, f.carbs, f.fats, f.vitamins, f.minerals));

// ── TEST USERS (one per role) ──────────────────────────────
const password    = bcrypt.hashSync("umoyo2025", 10);
const muchinga    = getProvince.get("Muchinga");
const lskDistrict = db.prepare("SELECT id FROM districts WHERE name = ? AND province_id = ?")
                      .get("Lavushimanda", muchinga.id);

const testUsers = [
  { full_name: "Test Community Member",   phone: "0970000001", role: "community_member"   },
  { full_name: "Test School Coordinator", phone: "0970000002", role: "school_coordinator" },
  { full_name: "Test Clinic Admin",       phone: "0970000003", role: "clinic_admin"        },
  { full_name: "Test Market Vendor",      phone: "0970000004", role: "market_vendor"       },
  { full_name: "Test Traditional Healer", phone: "0970000005", role: "traditional_healer"  },
  { full_name: "Test District Officer",   phone: "0970000006", role: "district_officer"    },
  { full_name: "Admin",                   phone: "0970000007", role: "system_admin"        },
];

const insertUser = db.prepare(`
  INSERT INTO users (full_name, phone, password_hash, role, province_id, district_id, area)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`);
testUsers.forEach(u =>
  insertUser.run(u.full_name, u.phone, password, u.role, muchinga.id, lskDistrict.id, "Lavushimanda")
);

// ── TEST INSTITUTIONS (one per role that needs one) ────────
const getUser = db.prepare("SELECT id FROM users WHERE phone = ?");

const insertInstitution = db.prepare(`
  INSERT INTO institutions
    (user_id, name, type, district_id, address, verified, operating_hours, contact_phone)
  VALUES (?, ?, ?, ?, ?, 1, '07:00-17:00', '0970000000')
`);

const institutionSeeds = [
  { phone: "0970000002", name: "Lavushimanda Primary School",   type: "school"          },
  { phone: "0970000003", name: "Lavushimanda Health Centre",    type: "clinic"          },
  { phone: "0970000004", name: "Lavushimanda Fresh Market",     type: "market"          },
  { phone: "0970000005", name: "Healers of Lavushimanda",       type: "healer_practice" },
];

institutionSeeds.forEach(({ phone, name, type }) => {
  const user = getUser.get(phone);
  if (user) {
    insertInstitution.run(user.id, name, type, lskDistrict.id, "Lavushimanda, Muchinga Province");
  }
});

console.log("Seed complete: 10 provinces, 116 districts, 15 foods, 7 test users, 4 test institutions");
console.log("Test login — Phone: 0970000001 to 0970000007 | Password: umoyo2025");
