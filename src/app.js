import express from "express";
import routes from "./config/routes.js";
import axios from "axios";

const app = express();

app.use(express.json());

app.use(async (req, res) => {
    const parts = req.path.split("/");

    const servicePrefix = "/" + parts[1];

    const remainingPath = parts.slice(2).join("/");

    if (!routes[servicePrefix]) {
        return res.status(404).json({
            error: "Route not found",
        });
    }

    const destURL =
        routes[servicePrefix] + (remainingPath ? `/${remainingPath}` : "");

    try {
        const response = await axios({
            method: req.method,
            url: destURL,
            data: req.body,
            headers: {
                ...req.headers,
            },
        });

        res.status(response.status).send(response.data);
    } catch (err) {
        res.status(err.response?.status || 500).send(err.response?.data);
    }
});

app.listen(3000, () => {
    console.log("Main service running on 3000");
});
