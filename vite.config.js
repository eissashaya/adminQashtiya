import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
    base: "/adminQashtiya/",
    build: {
        rollupOptions: {
            input: {
                main: resolve(import.meta.dirname, "index.html"),
                admin: resolve(import.meta.dirname, "admin/index.html")
            }
        }
    }
});
