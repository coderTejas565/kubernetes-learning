import express from "express";

const app = express();

app.use(express.json());

const APP_NAME = process.env.APP_NAME || "k8s-backend";
const NODE_ENV = process.env.NODE_ENV || "development";

app.get("/", (req, res) => {
  res.status(200).json({
    message: "Kubernetes backend is running",
    app: APP_NAME,
    pod: process.env.HOSTNAME,
  });
});

app.get("/health", (req, res) => {
    res.status(200).json({
        status: "alive",
    })
})

app.get("/ready", (req, res) => {
  res.status(200).json({
    status: "ready",
  });
});

app.get("/config", (req, res) => {
    res.status(200).json({
        app: APP_NAME,
        environment: NODE_ENV,
    })
})

// Unknown routes
app.use((req, res) => {
  res.status(404).json({
    error: "Route not found",
  });
});

export default app;