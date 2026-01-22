lucide.createIcons();

// --- STATE ---
let tasks = JSON.parse(localStorage.getItem('elite_tasks_v3')) || [];
let streakData = JSON.parse(localStorage.getItem('elite_streak_data')) || { count: 0, lastDate: null };
let undoStack = [];
let currentFilter = 'all';

// Initial Setup
updateStreakUI();
render();

// --- CORE FUNCTIONS ---

function addTask() {
    const input = document.getElementById('taskInput');
    const dateInput = document.getElementById('dateInput');
    const priority = document.getElementById('priorityInput').value;
    
    if (!input.value.trim()) return;

    const newTask = {
        id: Date.now(),
        text: input.value,
        dueDate: dateInput.value || null,
        priority: priority,
        completed: false,
        subtasks: [],
        createdAt: new Date().toISOString()
    };

    tasks.unshift(newTask);
    input.value = '';
    dateInput.value = '';
    saveAndRender();
}

function toggleTask(id) {
    const task = tasks.find(t => t.id === id);
    task.completed = !task.completed;
    
    if (task.completed) {
        confetti({ particleCount: 150, spread: 70, origin: { y: 0.7 } });
        checkStreak();
    }
    saveAndRender();
}

function checkStreak() {
    const today = new Date().toLocaleDateString();
    if (streakData.lastDate !== today) {
        streakData.count++;
        streakData.lastDate = today;
        localStorage.setItem('elite_streak_data', JSON.stringify(streakData));
        updateStreakUI();
    }
}

function deleteTask(id) {
    const index = tasks.findIndex(t => t.id === id);
    if (index === -1) return;

    undoStack.push(tasks[index]); 
    tasks.splice(index, 1);
    showToast("Task deleted");
    saveAndRender();
}

function undoDelete() {
    if (undoStack.length > 0) {
        tasks.push(undoStack.pop());
        if (undoStack.length === 0) hideToast();
        saveAndRender();
    }
}

// --- SUBTASK LOGIC ---

function toggleSubtaskInput(taskId) {
    const inputArea = document.getElementById(`sub-input-area-${taskId}`);
    inputArea.classList.toggle('hidden');
    if (!inputArea.classList.contains('hidden')) {
        inputArea.querySelector('input').focus();
    }
}

function handleSubtaskKey(event, taskId) {
    if (event.key === 'Enter' && event.target.value.trim() !== '') {
        const task = tasks.find(t => t.id === taskId);
        task.subtasks.push({
            id: Date.now(),
            text: event.target.value,
            completed: false
        });
        event.target.value = '';
        saveAndRender();
    }
}

function toggleSubtask(taskId, subId) {
    const task = tasks.find(t => t.id === taskId);
    const sub = task.subtasks.find(s => s.id === subId);
    sub.completed = !sub.completed;
    saveAndRender();
}

// --- RENDER LOGIC ---

function render() {
    const listElement = document.getElementById('taskList');
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    listElement.innerHTML = '';

    let filteredTasks = tasks.filter(t => {
        const matchesSearch = t.text.toLowerCase().includes(searchTerm);
        if (currentFilter === 'today') {
            const today = new Date().toISOString().split('T')[0];
            return matchesSearch && t.dueDate === today;
        }
        if (currentFilter === 'completed') return matchesSearch && t.completed;
        if (currentFilter === 'upcoming') {
            const today = new Date().toISOString().split('T')[0];
            return matchesSearch && t.dueDate > today;
        }
        return matchesSearch;
    });

    if (filteredTasks.length === 0 && searchTerm.length > 0) {
        renderEmptySearch(searchTerm);
        return;
    }

    filteredTasks.forEach(task => {
        const card = document.createElement('div');
        const isSoon = isDueSoon(task.dueDate) && !task.completed;
        card.className = `task-card ${task.completed ? 'completed' : ''} ${isSoon ? 'due-soon' : ''}`;
        
        card.innerHTML = `
            <div class="task-main-row">
                <input type="checkbox" ${task.completed ? 'checked' : ''} onchange="toggleTask(${task.id})">
                
                <div class="task-info">
                    <span class="task-text" contenteditable="true" onblur="editTask(${task.id}, this.innerText)">${task.text}</span>
                    <div class="task-meta-row">
                        <span class="badge badge-${task.priority}">${task.priority}</span>
                        ${task.dueDate ? `
                            <div class="task-date-tag">
                                <i data-lucide="calendar"></i>
                                <span>${task.dueDate}</span>
                            </div>
                        ` : ''}
                    </div>
                </div>

                <div class="task-actions">
                    <button class="icon-btn" onclick="toggleSubtaskInput(${task.id})" title="Add Subtask">
                        <i data-lucide="list-plus"></i>
                    </button>
                    <button class="icon-btn delete" onclick="deleteTask(${task.id})" title="Delete Task">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
            </div>

            <div id="sub-input-area-${task.id}" class="subtask-input-row hidden">
                <input type="text" placeholder="Add a sub-step..." onkeypress="handleSubtaskKey(event, ${task.id})">
            </div>

            <div class="subtask-list">
                ${task.subtasks.map(sub => `
                    <div class="subtask-item ${sub.completed ? 'done' : ''}">
                        <input type="checkbox" ${sub.completed ? 'checked' : ''} onchange="toggleSubtask(${task.id}, ${sub.id})">
                        <span>${sub.text}</span>
                    </div>
                `).join('')}
            </div>
        `;
        listElement.appendChild(card);
    });
    
    lucide.createIcons();
    updateProgress();
    updateSearchStatus(filteredTasks.length, searchTerm);
}

// --- HELPERS ---

function renderEmptySearch(query) {
    const listElement = document.getElementById('taskList');
    const searchWrapper = document.getElementById('searchWrapper');
    searchWrapper.classList.add('no-results-shake');
    setTimeout(() => searchWrapper.classList.remove('no-results-shake'), 400);

    listElement.innerHTML = `
        <div style="text-align:center; padding: 40px; color: var(--text-light);">
            <i data-lucide="search-x" style="width:48px; height:48px; margin-bottom:10px; opacity:0.5"></i>
            <p>No tasks match "${query}"</p>
        </div>
    `;
    lucide.createIcons();
}

function updateSearchStatus(count, term) {
    const searchCount = document.getElementById('searchCount');
    const clearBtn = document.getElementById('clearSearch');
    if (term.length > 0) {
        searchCount.innerText = `${count} match${count === 1 ? '' : 'es'} found`;
        clearBtn.classList.remove('hidden');
    } else {
        searchCount.innerText = '';
        clearBtn.classList.add('hidden');
    }
}

function editTask(id, newText) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.text = newText;
        localStorage.setItem('elite_tasks_v3', JSON.stringify(tasks));
    }
}

function isDueSoon(dateStr) {
    if (!dateStr) return false;
    const due = new Date(dateStr);
    const now = new Date();
    const diff = (due - now) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= 1;
}

function saveAndRender() {
    localStorage.setItem('elite_tasks_v3', JSON.stringify(tasks));
    render();
}

function updateStreakUI() {
    document.getElementById('streakDays').innerText = `${streakData.count} Day Streak`;
}

function updateProgress() {
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    document.getElementById('progressFill').style.width = percent + '%';
    document.getElementById('progressPercent').innerText = percent + '%';
}

// --- LISTENERS ---

document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter;
        render();
    });
});

document.getElementById('searchInput').addEventListener('input', render);
document.getElementById('clearSearch').addEventListener('click', () => {
    document.getElementById('searchInput').value = '';
    render();
    document.getElementById('searchInput').focus();
});

document.getElementById('addTaskBtn').addEventListener('click', addTask);
document.getElementById('taskInput').addEventListener('keypress', e => e.key === 'Enter' && addTask());

document.getElementById('themeToggle').addEventListener('click', () => {
    document.body.dataset.theme = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
    lucide.createIcons();
});

function showToast(msg) {
    const t = document.getElementById('toast');
    document.getElementById('toastMsg').innerText = msg;
    t.classList.remove('hidden');
    clearTimeout(window.toastTimer);
    window.toastTimer = setTimeout(hideToast, 5000);
}

function hideToast() {
    document.getElementById('toast').classList.add('hidden');
}