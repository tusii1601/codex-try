const todoForm = document.getElementById("todo-form");
const todoInput = document.getElementById("todo-input");
const todoList = document.getElementById("todo-list");

async function request(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    let message = "Request failed";
    try {
      const body = await response.json();
      message = body.error || message;
    } catch (_error) {
      // no-op for empty body
    }
    throw new Error(message);
  }
  return response.status === 204 ? null : response.json();
}

function todoElement(todo) {
  const item = document.createElement("li");
  item.className = "todo-item";

  const label = document.createElement("label");
  label.className = "todo-label";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = todo.completed;

  const title = document.createElement("span");
  title.className = `todo-title ${todo.completed ? "done" : ""}`;
  title.textContent = todo.title;

  checkbox.addEventListener("change", async () => {
    const updated = await request(`/api/todos/${todo.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: checkbox.checked })
    });
    title.className = `todo-title ${updated.completed ? "done" : ""}`;
  });

  label.append(checkbox, title);

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-btn";
  deleteButton.textContent = "Delete";
  deleteButton.addEventListener("click", async () => {
    await request(`/api/todos/${todo.id}`, { method: "DELETE" });
    item.remove();
  });

  item.append(label, deleteButton);
  return item;
}

async function loadTodos() {
  const todos = await request("/api/todos");
  todoList.replaceChildren(...todos.map(todoElement));
}

todoForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = todoInput.value.trim();
  if (!title) {
    return;
  }

  const todo = await request("/api/todos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title })
  });

  todoList.append(todoElement(todo));
  todoInput.value = "";
  todoInput.focus();
});

loadTodos().catch((error) => {
  todoList.textContent = error.message;
});
