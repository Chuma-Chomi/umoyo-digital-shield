const express = require("express");
const router = express.Router();
const db = require("../db/schema");

// In-memory cache — provinces and districts never change at runtime
let _provinces = null;
const _districtsByProvince = {};

router.get("/provinces", (req, res) => {
  if (!_provinces) {
    _provinces = db.prepare("SELECT * FROM provinces ORDER BY name").all();
  }
  res.json(_provinces);
});

router.get("/districts/:provinceId", (req, res) => {
  const pid = req.params.provinceId;
  if (!_districtsByProvince[pid]) {
    _districtsByProvince[pid] = db.prepare(
      "SELECT * FROM districts WHERE province_id = ? ORDER BY name"
    ).all(pid);
  }
  res.json(_districtsByProvince[pid]);
});

module.exports = router;
