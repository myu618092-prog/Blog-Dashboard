import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/auth": "http://127.0.0.1:8000",
      "/posts": "http://127.0.0.1:8000",
      "/authors": "http://127.0.0.1:8000",
      "/me": "http://127.0.0.1:8000",
      "/health": "http://127.0.0.1:8000"
    }
  }
});
