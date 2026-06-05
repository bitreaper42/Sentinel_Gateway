import express from "express";

const app = express();

app.get("/", (req, res) => {
  res.json({
    service: "CHAT_SERVICE",
    message: "Chat endpoint reached",
  });
});

app.listen(3002, () => {
  console.log("Chat Service running on 3002");
});
