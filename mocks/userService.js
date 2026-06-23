import express from "express";

const app = express();

app.get("/profile", (req, res) => {
    res.json({
        service: "USER_SERVICE",
        message: "Profile fetched",
    });
});

app.listen(3001, () => {
    console.log("User Service running on 3001");
});
