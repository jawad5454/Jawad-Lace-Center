name: Build Android APK

on:
  workflow_dispatch:
  push:
    branches:
      - main

permissions:
  contents: write

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Unpack zip, add Base44 API & Setup Checklist
        run: |
          set -e

          ZIP_FILE=$(find . -maxdepth 3 -name "*.zip" | head -n 1 || true)
          if [ -n "$ZIP_FILE" ]; then
            echo "Extracting: $ZIP_FILE"
            unzip -o "$ZIP_FILE" -d .
            rm -f "$ZIP_FILE"
          fi

          # Agar zip ke andar koi single nested project folder bana ho to usay root mein lao
          NESTED_DIR=$(find . -mindepth 1 -maxdepth 1 -type d ! -name ".git" ! -name ".github" ! -name "src" ! -name "android" ! -name "node_modules" | head -n 1 || true)
          if [ -n "$NESTED_DIR" ] && [ -f "$NESTED_DIR/package.json" ] && [ ! -f "package.json" ]; then
            mv "$NESTED_DIR"/* "$NESTED_DIR"/.[!.]* . 2>/dev/null || true
            rmdir "$NESTED_DIR" 2>/dev/null || true
          fi

          mkdir -p src/api src/components/mm

          cat << 'EOF' > src/api/base44Client.js
          import { createClient } from "@base44/sdk";

          const BASE_URL = "https://jawad-hamad-lace-center-copy-d16bdfcc.base44.app/api";
          const APP_ID = "6b26ca52fe9f5cead16bdfcc";

          export function createAppClient(token) {
            return createClient({
              appId: APP_ID,
              baseUrl: BASE_URL,
              headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
          }

          function makeEntityApi(client, entityName) {
            const entity = client.entities[entityName];
            return {
              list: ({ q, limit = 100, skip = 0, sortBy = "-created_date" } = {}) =>
                entity.list({ q, limit, skip, sort_by: sortBy }),
              get: (id) => entity.get(id),
              create: (data) => entity.create(data),
              update: (id, data) => entity.update(id, data),
              delete: (id) => entity.delete(id),
              deleteMany: (filter) => entity.deleteMany(filter),
              bulkCreate: (rows) => entity.bulkCreate(rows),
              restore: (id) => entity.restore(id),
            };
          }

          export function createApi(token) {
            const client = createAppClient(token);
            return {
              client,
              appSettings: makeEntityApi(client, "AppSettings"),
              darkhwast: makeEntityApi(client, "Darkhwast"),
              partnershipTx: makeEntityApi(client, "PartnershipTx"),
              orderLineItem: makeEntityApi(client, "OrderLineItem"),
              orders: makeEntityApi(client, "Order"),
              hisabAccount: makeEntityApi(client, "HisabAccount"),
            };
          }
          EOF

          cat << 'EOF' > src/api/restFallback.js
          const BASE_URL = "https://jawad-hamad-lace-center-copy-d16bdfcc.base44.app/api";

          export async function restEntityRequest(entityName, method, token, { path = "", query, body } = {}) {
            const url = new URL(`${BASE_URL}/entities/${entityName}${path}`);
            if (query) {
              Object.entries(query).forEach(([k, v]) => {
                if (v !== undefined && v !== null) {
                  url.searchParams.set(k, typeof v === "string" ? v : JSON.stringify(v));
                }
              });
            }

            const res = await fetch(url.toString(), {
              method,
              headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
              body: body ? JSON.stringify(body) : undefined,
            });

            if (!res.ok) throw new Error(`${entityName} ${method} failed: ${res.status}`);
            return res.status === 204 ? null : res.json();
          }
          EOF

          cat << 'EOF' > src/components/mm/MMShopSetupView.jsx
          import React, { useState, useEffect } from "react";

          const INITIAL_TASKS = [
            { id: 1, phase: "Phase 1: Dhancha & Hifazat", title: "Dukan ka shutter aage nikalna", done: false },
            { id: 2, phase: "Phase 1: Dhancha & Hifazat", title: "Pillar glass shelves ke kinaron par side guard lagana", done: false },
            { id: 3, phase: "Phase 1: Dhancha & Hifazat", title: "Tooti hui sheeshe ki almariyon ki marammat", done: false },
            { id: 4, phase: "Phase 1: Dhancha & Hifazat", title: "Shop front par naya board lagana (customer shift)", done: false },
            { id: 5, phase: "Phase 2: Saman & Thakan Kam Karna", title: "9-foot unche khanon mein sirf extra stock rakhna, rozana saman 3-6ft mein lana", done: false },
            { id: 6, phase: "Phase 2: Saman & Thakan Kam Karna", title: "Konon wali rolling almariyon ki jagah zyada saman wali shelves set karna", done: false },
            { id: 7, phase: "Phase 2: Saman & Thakan Kam Karna", title: "Har khane par category label lagana taake saman foran mile", done: false },
            { id: 8, phase: "Phase 3: Counter & Nazar", title: "Lohe ke frame aur glass top wala naya counter banwana", done: false },
            { id: 9, phase: "Phase 3: Counter & Nazar", title: "Counter ke peeche uncha step platform rakhna (back customers par nazar)", done: false },
            { id: 10, phase: "Phase 4: Hisab & Tech", title: "1-Oct-2026 se baqi hisab roz 30 min de kar mukammal karna", done: false },
            { id: 11, phase: "Phase 4: Hisab & Tech", title: "Naye dukan mein CCTV camera setup", done: false },
            { id: 12, phase: "Phase 4: Hisab & Tech", title: "POS billing machine aur shop app ke baqi kaam", done: false },
            { id: 13, phase: "Phase 4: Hisab & Tech", title: "Internet business (jawad.net) setup plan", done: false }
          ];

          export default function MMShopSetupView({ onClose }) {
            const [tasks, setTasks] = useState(() => {
              try {
                const s = localStorage.getItem("jlc_setup_tasks_v1");
                return s ? JSON.parse(s) : INITIAL_TASKS;
              } catch {
                return INITIAL_TASKS;
              }
            });
            const [newTitle, setNewTitle] = useState("");
            const [newPhase, setNewPhase] = useState("Phase 1: Dhancha & Hifazat");

            useEffect(() => {
              try { localStorage.setItem("jlc_setup_tasks_v1", JSON.stringify(tasks)); } catch {}
            }, [tasks]);

            const toggleTask = (id) => {
              setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
            };

            const addTask = (e) => {
              e.preventDefault();
              if (!newTitle.trim()) return;
              setTasks((prev) => [...prev, { id: Date.now(), phase: newPhase, title: newTitle.trim(), done: false }]);
              setNewTitle("");
            };

            const phases = Array.from(new Set(tasks.map((t) => t.phase)));
            const doneCount = tasks.filter((t) => t.done).length;

            return (
              <div className="fixed inset-0 z-50 bg-background overflow-y-auto p-3 space-y-3 pb-24">
                <div className="flex items-center justify-between bg-card border border-border rounded-xl p-3 sticky top-0 z-10">
                  <strong className="text-sm">Naye Dukan Setup ({doneCount}/{tasks.length})</strong>
                  {onClose && (
                    <button type="button" onClick={onClose} className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold">
                      Band Karo
                    </button>
                  )}
                </div>
                <form onSubmit={addTask} className="bg-card border border-border rounded-xl p-3 space-y-2">
                  <input
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Naya kaam likhein..."
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
                  />
                  <div className="flex gap-2">
                    <select
                      value={newPhase}
                      onChange={(e) => setNewPhase(e.target.value)}
                      className="flex-1 px-2 py-2 rounded-lg border border-border bg-background text-xs font-semibold"
                    >
                      <option value="Phase 1: Dhancha & Hifazat">Phase 1: Dhancha & Hifazat</option>
                      <option value="Phase 2: Saman & Thakan Kam Karna">Phase 2: Saman & Thakan Kam Karna</option>
                      <option value="Phase 3: Counter & Nazar">Phase 3: Counter & Nazar</option>
                      <option value="Phase 4: Hisab & Tech">Phase 4: Hisab & Tech</option>
                    </select>
                    <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold">
                      Add
                    </button>
                  </div>
                </form>
                {phases.map((ph) => (
                  <div key={ph} className="bg-card border border-border rounded-xl overflow-hidden">
                    <div className="px-3 py-2 bg-slate-50 border-b border-border text-xs font-extrabold">{ph}</div>
                    <div className="divide-y divide-border">
                      {tasks.filter((t) => t.phase === ph).map((item) => (
                        <label key={item.id} className="flex items-start gap-2.5 px-3 py-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.done}
                            onChange={() => toggleTask(item.id)}
                            className="mt-1"
                          />
                          <span className={`text-xs ${item.done ? "line-through text-muted-foreground" : "font-semibold"}`}>{item.title}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            );
          }
          EOF

          node -e '
          const fs = require("fs");
          const p = "src/components/mm/MMMoreView.jsx";
          if (fs.existsSync(p)) {
            let s = fs.readFileSync(p, "utf8");
            if (!s.includes("MMShopSetupView")) {
              s = s.replace(/(import\s+MMConfigPage[^\n]*\n)/, "$1import MMShopSetupView from \"./MMShopSetupView\";\n");
              s = s.replace(/(const\s+\[configOpen,\s*setConfigOpen\]\s*=\s*useState\(false\);)/, "$1\n  const [setupOpen, setSetupOpen] = useState(false);");
              s = s.replace(/(<MMConfigPage[^>]*\/>)/, "$1\n      {setupOpen && <MMShopSetupView onClose={() => setSetupOpen(false)} />}");
              s = s.replace(/(<button[^>]*setConfigOpen\(true\)[^>]*>)/, "<button type=\"button\" onClick={() => setSetupOpen(true)} className=\"w-full text-left bg-card border border-border rounded-xl p-3 text-sm font-bold mb-2\">Naye Dukan Setup Checklist</button>\n        $1");
              fs.writeFileSync(p, s);
            }
          }
          '

          git config user.name "github-actions[bot]"
          git config user.email "github-actions[bot]@users.noreply.github.com"
          git add -A
          if ! git diff --cached --quiet; then
            git commit -m "Unpack zip, add Base44 API client and Shop Setup Checklist"
            git push origin HEAD:main
          fi

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - name: Install dependencies and build web
        run: |
          if [ -f package-lock.json ]; then npm ci; else npm install; fi
          npm run build

      - name: Setup Java and Android SDK
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 17

      - name: Sync Capacitor and build APK
        run: |
          if [ -d android ]; then
            npx cap sync android
            cd android
            chmod +x gradlew
            ./gradlew assembleDebug
          else
            echo "android folder nahi mila; web build mukammal hua"
          fi

      - name: Upload APK
        if: hashFiles('android/app/build/outputs/apk/debug/app-debug.apk') != ''
        uses: actions/upload-artifact@v4
        with:
          name: app-debug-apk
          path: android/app/build/outputs/apk/debug/app-debug.apk
