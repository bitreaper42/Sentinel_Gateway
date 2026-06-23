// export default {
//     // Backend service routing
//     services: {
//         "/users": "http://localhost:3001",
//         "/ai-chat": "http://localhost:3002",
//         "/admin": "http://localhost:3003",
//     },

//     // Public endpoints that do not require JWT or API Key
//     publicPaths: ["/users/register", "/users/login"],
// };

export default {
    // Service directory: Mapping route prefixes to internal ports and container hosts
    services: {
        "/users": { host: "user_service", port: 3001 },
        "/ai-chat": { host: "chat_service", port: 3002 },
        "/admin": { host: "admin_service", port: 3003 },
    },

    // Public endpoints that do not require JWT or API Key
    publicPaths: ["/users/register", "/users/login"],
};
