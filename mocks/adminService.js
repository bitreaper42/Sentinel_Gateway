import express from "express";

const app = express();

app.get("/dashboard", (req, res) => {
  res.json({
    service: "ADMIN_SERVICE",
    message: "Dashboard loaded",
  });
});

app.listen(3003, () => {
  console.log("Admin Service running on 3003");
});
