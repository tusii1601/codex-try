const http = require("http");
const fs = require("fs/promises");
const path = require("path");

const PORT = process.env.PORT || 3000;
const DATA_PATH = path.join(__dirname, "todos.json");
const PUBLIC_DIR = path.join(__dirname, "public");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

async function readTodos() {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf-8");
    return JSON.parse(raw);
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

async function writeTodos(todos) {
  await fs.writeFile(DATA_PATH, JSON.stringify(todos, null, 2));
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": mimeTypes[".json"] });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (_error) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

async function serveStatic(req, res) {
  const reqPath = req.url === "/" ? "/index.html" : req.url;
  const cleanPath = path.normalize(reqPath).replace(/^\.{2}(\/|\\|$)/, "");
  const filePath = path.join(PUBLIC_DIR, cleanPath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  try {
    const content = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
    res.end(content);
  } catch (_error) {
    res.writeHead(404);
    res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (url.pathname === "/api/todos" && req.method === "GET") {
      return sendJson(res, 200, await readTodos());
    }

    if (url.pathname === "/api/todos" && req.method === "POST") {
      const body = await parseBody(req);
      const title = typeof body.title === "string" ? body.title.trim() : "";
      if (!title) return sendJson(res, 400, { error: "Title is required." });

      const todos = await readTodos();
      const todo = { id: Date.now(), title, completed: false };
      todos.push(todo);
      await writeTodos(todos);
      return sendJson(res, 201, todo);
    }

    const todoMatch = url.pathname.match(/^\/api\/todos\/(\d+)$/);
    if (todoMatch && req.method === "PATCH") {
      const todoId = Number(todoMatch[1]);
      const body = await parseBody(req);
      const todos = await readTodos();
      const todo = todos.find((item) => item.id === todoId);
      if (!todo) return sendJson(res, 404, { error: "Todo not found." });

      if (typeof body.completed === "boolean") todo.completed = body.completed;
      if (typeof body.title === "string" && body.title.trim()) todo.title = body.title.trim();

      await writeTodos(todos);
      return sendJson(res, 200, todo);
    }

    if (todoMatch && req.method === "DELETE") {
      const todoId = Number(todoMatch[1]);
      const todos = await readTodos();
      const nextTodos = todos.filter((item) => item.id !== todoId);
      if (nextTodos.length === todos.length) return sendJson(res, 404, { error: "Todo not found." });

      await writeTodos(nextTodos);
      res.writeHead(204);
      return res.end();
    }

    return serveStatic(req, res);
  } catch (error) {
    return sendJson(res, 500, { error: error.message });
  }
});

server.listen(PORT, () => {
  console.log(`Todo app running on http://localhost:${PORT}`);
});
