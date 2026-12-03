"use strict";

// Every task lives in the browser so the list is available again after a refresh.
const STORAGE_KEY = "daymark-tasks-v1";
const CATEGORY_LABELS = {
  personal: "Personal",
  college: "College",
  work: "Work",
  other: "Other",
};
const PRIORITY_LABELS = { high: "High", medium: "Medium", low: "Low" };

const elements = {
  currentDate: document.getElementById("currentDate"),
  taskForm: document.getElementById("taskForm"),
  taskInput: document.getElementById("taskInput"),
  taskCategory: document.getElementById("taskCategory"),
  taskPriority: document.getElementById("taskPriority"),
  taskDeadline: document.getElementById("taskDeadline"),
  searchInput: document.getElementById("searchInput"),
  taskList: document.getElementById("taskList"),
  totalCount: document.getElementById("totalCount"),
  completedCount: document.getElementById("completedCount"),
  pendingCount: document.getElementById("pendingCount"),
  completionPercent: document.getElementById("completionPercent"),
  progressBar: document.getElementById("progressBar"),
  progressFill: document.getElementById("progressFill"),
  progressHint: document.getElementById("progressHint"),
  visibleTaskCount: document.getElementById("visibleTaskCount"),
  clearCompleted: document.getElementById("clearCompleted"),
  allDoneMessage: document.getElementById("allDoneMessage"),
  editDialog: document.getElementById("editDialog"),
  editForm: document.getElementById("editForm"),
  editTaskId: document.getElementById("editTaskId"),
  editTaskInput: document.getElementById("editTaskInput"),
  editTaskCategory: document.getElementById("editTaskCategory"),
  editTaskPriority: document.getElementById("editTaskPriority"),
  editTaskDeadline: document.getElementById("editTaskDeadline"),
  confirmationDialog: document.getElementById("confirmationDialog"),
  confirmationTitle: document.getElementById("confirmationTitle"),
  confirmationMessage: document.getElementById("confirmationMessage"),
  confirmAction: document.getElementById("confirmAction"),
};

let tasks = loadTasks();
let activeFilter = "all";
let pendingConfirmation = null;

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function loadTasks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (task) =>
        task &&
        typeof task.id === "string" &&
        typeof task.text === "string" &&
        typeof task.completed === "boolean" &&
        Object.hasOwn(CATEGORY_LABELS, task.category) &&
        Object.hasOwn(PRIORITY_LABELS, task.priority),
    );
  } catch (error) {
    console.warn("Saved tasks could not be read. Starting with an empty list.", error);
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (error) {
    console.warn("Your changes could not be saved in this browser.", error);
  }
}

function refreshCurrentDate() {
  const now = new Date();
  elements.currentDate.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(now);
  elements.currentDate.dateTime = now.toISOString();
}

function taskMatchesFilter(task) {
  if (activeFilter === "pending") return !task.completed;
  if (activeFilter === "completed") return task.completed;
  if (activeFilter === "high") return task.priority === "high";
  return true;
}

function taskMatchesSearch(task) {
  return task.text.toLocaleLowerCase().includes(elements.searchInput.value.trim().toLocaleLowerCase());
}

function getVisibleTasks() {
  return tasks
    .filter((task) => taskMatchesFilter(task) && taskMatchesSearch(task))
    .sort((first, second) => {
      if (first.completed !== second.completed) return Number(first.completed) - Number(second.completed);
      if (!first.deadline && !second.deadline) return second.createdAt - first.createdAt;
      if (!first.deadline) return 1;
      if (!second.deadline) return -1;
      return new Date(first.deadline).getTime() - new Date(second.deadline).getTime();
    });
}

function formatDeadline(value) {
  const deadline = new Date(value);
  if (Number.isNaN(deadline.getTime())) return { label: "Date unavailable", overdue: false };

  const dateLabel = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(deadline);
  const timeLabel = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(deadline);
  const today = new Date();
  const isSameDay = deadline.toDateString() === today.toDateString();
  const isTomorrow = deadline.toDateString() === new Date(today.getTime() + 86400000).toDateString();
  const dayPrefix = isSameDay ? "Today · " : isTomorrow ? "Tomorrow · " : "";
  return {
    label: `${dayPrefix}${dateLabel} · ${timeLabel}`,
    overdue: !tasks.some((task) => task.completed && task.deadline === value) && deadline.getTime() < Date.now(),
  };
}

function createIconButton(action, taskId, title, icon) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `icon-button${action === "delete" ? " icon-button--delete" : ""}`;
  button.dataset.action = action;
  button.dataset.id = taskId;
  button.setAttribute("aria-label", `${title} task`);
  button.title = `${title} task`;
  button.innerHTML = icon;
  return button;
}

function renderTask(task) {
  const row = document.createElement("article");
  row.className = `task-row${task.completed ? " is-completed" : ""}`;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-check";
  checkbox.checked = task.completed;
  checkbox.dataset.action = "toggle";
  checkbox.dataset.id = task.id;
  checkbox.setAttribute("aria-label", `${task.completed ? "Mark as not done" : "Mark as done"}: ${task.text}`);

  const content = document.createElement("div");
  content.className = "task-content";

  const name = document.createElement("p");
  name.className = "task-name";
  name.textContent = task.text;
  content.append(name);

  const details = document.createElement("div");
  details.className = "task-details";

  const category = document.createElement("span");
  category.className = `task-tag task-tag--${task.category}`;
  category.textContent = CATEGORY_LABELS[task.category];
  details.append(category);

  const priority = document.createElement("span");
  priority.className = `priority-tag priority-tag--${task.priority}`;
  priority.textContent = `${PRIORITY_LABELS[task.priority]} priority`;
  details.append(priority);

  if (task.deadline) {
    const due = document.createElement("span");
    const deadline = formatDeadline(task.deadline);
    due.className = `due-tag${deadline.overdue && !task.completed ? " is-overdue" : ""}`;
    due.textContent = deadline.overdue && !task.completed ? `Overdue · ${deadline.label}` : deadline.label;
    details.append(due);
  }

  content.append(details);

  const actions = document.createElement("div");
  actions.className = "task-actions";
  actions.append(
    createIconButton(
      "edit",
      task.id,
      "Edit",
      '<svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="m12.5 4 3.5 3.5M5 15l2.8-.55 8.2-8.2a1.77 1.77 0 0 0-2.5-2.5l-8.2 8.2L5 15Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.35"/><path d="M5 15h10" stroke="currentColor" stroke-linecap="round" stroke-width="1.35"/></svg>',
    ),
    createIconButton(
      "delete",
      task.id,
      "Delete",
      '<svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M3.75 5.75h12.5m-10.75 0 .7 10.1h7.6l.7-10.1m-6.1 0v-1.5h3v1.5m-1.5 3v4m-2.25-4v4m4.5-4v4" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.3"/></svg>',
    ),
  );

  row.append(checkbox, content, actions);
  return row;
}

function renderEmptyState() {
  const empty = document.createElement("div");
  empty.className = "empty-state";
  const icon = document.createElement("span");
  icon.className = "empty-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = '<svg viewBox="0 0 28 28" fill="none"><rect x="5" y="6" width="18" height="17" rx="3" stroke="currentColor" stroke-width="1.5"/><path d="M9 4.75v3m10-3v3M5.5 11h17M9 15h4m-4 4h7" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"/></svg>';
  const title = document.createElement("p");
  title.className = "empty-title";
  const copy = document.createElement("p");
  copy.className = "empty-copy";

  if (tasks.length === 0) {
    title.textContent = "A fresh page, just for you.";
    copy.textContent = "Add a task whenever something is ready to find its way onto your list.";
  } else {
    title.textContent = elements.searchInput.value ? "No matching tasks." : "Nothing in this view.";
    copy.textContent = elements.searchInput.value
      ? "Try a different search, or adjust the task filter."
      : "There are no tasks here at the moment. Choose another filter to see more.";
  }

  empty.append(icon, title, copy);
  return empty;
}

function renderDashboard() {
  const completed = tasks.filter((task) => task.completed).length;
  const pending = tasks.length - completed;
  const percentage = tasks.length === 0 ? 0 : Math.round((completed / tasks.length) * 100);

  elements.totalCount.textContent = String(tasks.length);
  elements.completedCount.textContent = String(completed);
  elements.pendingCount.textContent = String(pending);
  elements.completionPercent.textContent = `${percentage}%`;
  elements.progressBar.setAttribute("aria-valuenow", String(percentage));
  elements.progressFill.style.width = `${percentage}%`;
  elements.progressHint.textContent = percentage === 100 ? "You did it!" : percentage > 0 ? "Nice work" : "Keep going";
  elements.clearCompleted.hidden = completed === 0;
  elements.allDoneMessage.hidden = tasks.length === 0 || pending !== 0;
}

function renderTasks() {
  const visibleTasks = getVisibleTasks();
  elements.visibleTaskCount.textContent = String(visibleTasks.length);
  elements.taskList.replaceChildren(...visibleTasks.map(renderTask));
  if (visibleTasks.length === 0) elements.taskList.append(renderEmptyState());
  renderDashboard();
}

function addTask(event) {
  event.preventDefault();
  const text = elements.taskInput.value.trim();
  if (!text) {
    elements.taskInput.focus();
    return;
  }

  const deadlineValue = elements.taskDeadline.value;
  tasks.push({
    id: makeId(),
    text,
    category: elements.taskCategory.value,
    priority: elements.taskPriority.value,
    deadline: deadlineValue || "",
    completed: false,
    createdAt: Date.now(),
  });

  saveTasks();
  elements.taskForm.reset();
  elements.taskPriority.value = "medium";
  renderTasks();
  elements.taskInput.focus();
}

function updateTaskCompletion(taskId, isCompleted) {
  tasks = tasks.map((task) => (task.id === taskId ? { ...task, completed: isCompleted } : task));
  saveTasks();
  renderTasks();
  elements.taskList.querySelector(`[data-id="${taskId}"][data-action="toggle"]`)?.focus();
}

function openEditDialog(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return;
  elements.editTaskId.value = task.id;
  elements.editTaskInput.value = task.text;
  elements.editTaskCategory.value = task.category;
  elements.editTaskPriority.value = task.priority;
  elements.editTaskDeadline.value = task.deadline;
  elements.editDialog.showModal();
  elements.editTaskInput.focus();
  elements.editTaskInput.select();
}

function saveEditedTask(event) {
  event.preventDefault();
  const taskId = elements.editTaskId.value;
  const text = elements.editTaskInput.value.trim();
  if (!taskId || !text) {
    elements.editTaskInput.focus();
    return;
  }

  tasks = tasks.map((task) =>
    task.id === taskId
      ? {
          ...task,
          text,
          category: elements.editTaskCategory.value,
          priority: elements.editTaskPriority.value,
          deadline: elements.editTaskDeadline.value,
        }
      : task,
  );
  saveTasks();
  elements.editDialog.close();
  renderTasks();
}

function showConfirmation({ title, message, buttonLabel, onConfirm }) {
  elements.confirmationTitle.textContent = title;
  elements.confirmationMessage.textContent = message;
  elements.confirmAction.textContent = buttonLabel;
  pendingConfirmation = onConfirm;
  elements.confirmationDialog.showModal();
}

function requestDelete(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return;
  showConfirmation({
    title: "Remove this task?",
    message: `“${task.text}” will be removed from your list. This cannot be undone.`,
    buttonLabel: "Remove task",
    onConfirm: () => {
      tasks = tasks.filter((item) => item.id !== taskId);
      saveTasks();
      renderTasks();
    },
  });
}

function requestClearCompleted() {
  const completedCount = tasks.filter((task) => task.completed).length;
  if (completedCount === 0) return;
  showConfirmation({
    title: `Clear ${completedCount} completed ${completedCount === 1 ? "task" : "tasks"}?`,
    message: "Completed tasks will be permanently removed from your list.",
    buttonLabel: "Clear completed",
    onConfirm: () => {
      tasks = tasks.filter((task) => !task.completed);
      saveTasks();
      renderTasks();
    },
  });
}

function handleTaskAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button || !elements.taskList.contains(button)) return;
  if (button.dataset.action === "edit") openEditDialog(button.dataset.id);
  if (button.dataset.action === "delete") requestDelete(button.dataset.id);
}

function updateActiveFilter(event) {
  const filterButton = event.target.closest("button[data-filter]");
  if (!filterButton) return;
  activeFilter = filterButton.dataset.filter;
  document.querySelectorAll(".filter-button").forEach((button) => {
    const isActive = button === filterButton;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
  renderTasks();
}

function handleConfirmation() {
  const action = pendingConfirmation;
  pendingConfirmation = null;
  elements.confirmationDialog.close();
  if (action) action();
}

document.addEventListener("DOMContentLoaded", () => {
  refreshCurrentDate();
  renderTasks();

  elements.taskForm.addEventListener("submit", addTask);
  elements.taskList.addEventListener("change", (event) => {
    const checkbox = event.target.closest('input[data-action="toggle"]');
    if (checkbox) updateTaskCompletion(checkbox.dataset.id, checkbox.checked);
  });
  elements.taskList.addEventListener("click", handleTaskAction);
  elements.searchInput.addEventListener("input", renderTasks);
  document.querySelector(".filter-row").addEventListener("click", updateActiveFilter);
  elements.clearCompleted.addEventListener("click", requestClearCompleted);

  elements.editForm.addEventListener("submit", saveEditedTask);
  document.getElementById("cancelEdit").addEventListener("click", () => elements.editDialog.close());
  document.getElementById("closeEditDialog").addEventListener("click", () => elements.editDialog.close());

  elements.confirmAction.addEventListener("click", handleConfirmation);
  document.getElementById("cancelConfirmation").addEventListener("click", () => {
    pendingConfirmation = null;
    elements.confirmationDialog.close();
  });
  document.getElementById("closeConfirmation").addEventListener("click", () => {
    pendingConfirmation = null;
    elements.confirmationDialog.close();
  });
  elements.confirmationDialog.addEventListener("close", () => {
    pendingConfirmation = null;
  });

  document.getElementById("jumpToTask").addEventListener("click", () => {
    elements.taskInput.focus();
    elements.taskInput.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && document.activeElement !== elements.searchInput) {
      const activeTag = document.activeElement?.tagName;
      if (activeTag !== "INPUT" && activeTag !== "TEXTAREA") {
        event.preventDefault();
        elements.searchInput.focus();
      }
    }
  });
});