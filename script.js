/**
 * STATE MANAGEMENT (The "Store")
 * Implements a Pub/Sub pattern to notify components of changes.
 */
class Store {
    constructor() {
        // Load from LocalStorage or initialize default
        const saved = localStorage.getItem('kanban_data');
        this.state = saved ? JSON.parse(saved) : {
            tasks: [
                { id: 't1', title: 'Analyze requirements', status: 'todo', priority: 'high', created: Date.now() },
                { id: 't2', title: 'Setup Repo', status: 'doing', priority: 'medium', created: Date.now() }
            ]
        };
        this.subscribers = [];
    }

    // Subscribe to changes
    subscribe(callback) {
        this.subscribers.push(callback);
    }

    // Notify all subscribers
    notify() {
        localStorage.setItem('kanban_data', JSON.stringify(this.state));
        this.subscribers.forEach(cb => cb(this.state));
    }

    // Actions
    addTask(task) {
        this.state.tasks.push({
            id: 'task_' + Date.now(),
            created: Date.now(),
            ...task
        });
        this.notify();
    }

    deleteTask(id) {
        this.state.tasks = this.state.tasks.filter(t => t.id !== id);
        this.notify();
    }

    moveTask(id, newStatus) {
        const task = this.state.tasks.find(t => t.id === id);
        if (task && task.status !== newStatus) {
            task.status = newStatus;
            this.notify();
        }
    }
}

/**
 * UI COMPONENT BASE
 * A simple abstract class for rendering HTML.
 */
class Component {
    constructor(hostElementId, store) {
        this.hostElement = document.getElementById(hostElementId);
        this.store = store;
        this.store.subscribe(() => this.render());
    }
    render() { /* Override me */ }
}

/**
 * DRAG AND DROP MANAGER
 * Handles the HTML5 Drag & Drop API complexity.
 */
class DragDropManager {
    constructor(store) {
        this.store = store;
        this.draggedId = null;
    }

    handleDragStart(e) {
        this.draggedId = e.target.dataset.id;
        e.target.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
    }

    handleDragEnd(e) {
        e.target.classList.remove('dragging');
        this.draggedId = null;
    }

    handleDragOver(e) {
        e.preventDefault(); // Necessary to allow dropping
        e.dataTransfer.dropEffect = 'move';
        return false;
    }

    handleDrop(e, status) {
        e.stopPropagation();
        if (this.draggedId) {
            this.store.moveTask(this.draggedId, status);
        }
        return false;
    }
}

/**
 * MAIN APP COMPONENT
 * Renders the Board, Columns, and Tasks.
 */
class KanbanBoard extends Component {
    constructor(hostElementId, store) {
        super(hostElementId, store);
        this.ddManager = new DragDropManager(store);
        this.columns = ['todo', 'doing', 'done'];
        this.render(); // Initial render
    }

    render() {
        this.hostElement.innerHTML = '';
        
        // Header
        const header = document.createElement('header');
        header.innerHTML = `<h1>Kanban Project Board</h1>`;
        this.hostElement.appendChild(header);

        // Main Board Area
        const main = document.createElement('main');
        const boardDiv = document.createElement('div');
        boardDiv.className = 'board';

        this.columns.forEach(status => {
            const column = this.createColumn(status);
            boardDiv.appendChild(column);
        });

        main.appendChild(boardDiv);
        this.hostElement.appendChild(main);
    }

    createColumn(status) {
        const tasks = this.store.state.tasks.filter(t => t.status === status);
        
        const colDiv = document.createElement('div');
        colDiv.className = 'column';
        
        // Column Header
        colDiv.innerHTML = `
            <div class="column-header">
                <span class="column-title">${status}</span>
                <span class="task-count">${tasks.length}</span>
            </div>
        `;

        // Task List Container
        const taskList = document.createElement('div');
        taskList.className = 'task-list';
        taskList.addEventListener('dragover', (e) => this.ddManager.handleDragOver(e));
        taskList.addEventListener('drop', (e) => this.ddManager.handleDrop(e, status));

        tasks.forEach(task => {
            taskList.appendChild(this.createTaskCard(task));
        });

        colDiv.appendChild(taskList);

        // Add Task Form (Only for Todo column for simplicity)
        if (status === 'todo') {
            colDiv.appendChild(this.createAddForm());
        }

        return colDiv;
    }

    createTaskCard(task) {
        const card = document.createElement('div');
        card.className = `task-card priority-${task.priority}`;
        card.draggable = true;
        card.dataset.id = task.id;

        card.innerHTML = `
            <div class="task-content">${task.title}</div>
            <div class="task-meta">
                <span>${new Date(task.created).toLocaleDateString()}</span>
                <button class="delete-btn">Delete</button>
            </div>
        `;

        // Events
        card.addEventListener('dragstart', (e) => this.ddManager.handleDragStart(e));
        card.addEventListener('dragend', (e) => this.ddManager.handleDragEnd(e));
        
        card.querySelector('.delete-btn').addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent drag start
            this.store.deleteTask(task.id);
        });

        return card;
    }

    createAddForm() {
        const formDiv = document.createElement('div');
        formDiv.className = 'add-task-form';
        formDiv.innerHTML = `
            <div class="input-group">
                <input type="text" placeholder="New Task..." id="new-task-input">
                <select id="new-task-priority">
                    <option value="low">Low Priority</option>
                    <option value="medium" selected>Medium Priority</option>
                    <option value="high">High Priority</option>
                </select>
                <button class="add-btn">Add Card</button>
            </div>
        `;

        const btn = formDiv.querySelector('.add-btn');
        btn.onclick = () => {
            const input = formDiv.querySelector('#new-task-input');
            const priority = formDiv.querySelector('#new-task-priority');
            
            if (input.value.trim()) {
                this.store.addTask({
                    title: input.value,
                    status: 'todo',
                    priority: priority.value
                });
                input.value = ''; // Input clears automatically on re-render, but this is immediate feedback
            }
        };

        return formDiv;
    }
}

// === INITIALIZATION ===
document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize Store
    const appStore = new Store();

    // 2. Mount App
    new KanbanBoard('app-root', appStore);
});
