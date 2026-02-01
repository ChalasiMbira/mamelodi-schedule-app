// Main Application JavaScript
class MamelodiScheduleApp {
    constructor() {
        this.init();
    }

    init() {
        // DOM Elements
        this.elements = {
            loginScreen: document.getElementById('login-screen'),
            loginGroupNumber: document.getElementById('login-group-number'),
            loginButton: document.getElementById('login-button'),
            loginMessage: document.getElementById('login-message'),
            scheduleScreen: document.getElementById('schedule-screen'),
            classesContainer: document.getElementById('classes-container'),
            daySelector: document.getElementById('day-selector'),
            refreshFab: document.getElementById('refresh-fab'),
            todayFab: document.getElementById('today-fab'),
            logoutButton: document.getElementById('logout-button'),
            appNotification: document.getElementById('app-notification'),
            teacherProfileModal: document.getElementById('teacher-profile-modal'),
            greetingText: document.getElementById('greeting-text'),
            currentGroupInfo: document.getElementById('current-group-info'),
            currentDate: document.getElementById('current-date'),
            sectionTitle: document.getElementById('section-title'),
            loadingState: document.getElementById('loading-state'),
            noClassesMessage: document.getElementById('no-classes-message'),
            offlineIndicator: document.getElementById('offline-indicator'),
            connectionStatus: document.getElementById('connection-status'),
            currentDayDisplay: document.getElementById('current-day-display'),
            currentTimeStatus: document.getElementById('current-time-status')
        };

        // App State
        this.state = {
            currentGroup: null,
            currentDayIndex: 0,
            allSchedules: [],
            teachers: [],
            touchStartX: 0,
            touchEndX: 0,
            isOnline: navigator.onLine
        };

        // Days of Week
        this.daysOfWeek = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

        // Initialize
        this.bindEvents();
        this.updateGreeting();
        this.updateCurrentDate();
        this.updateTime();
        this.checkOnlineStatus();
        this.loadFromLocalStorage();
        this.setupPeriodicUpdates();
    }

    bindEvents() {
        // Login
        this.elements.loginButton.addEventListener('click', () => this.handleLogin());
        this.elements.loginGroupNumber.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleLogin();
        });

        // Navigation
        this.elements.daySelector.addEventListener('click', (e) => this.handleDayClick(e));
        this.elements.refreshFab.addEventListener('click', () => this.refreshSchedule());
        this.elements.todayFab.addEventListener('click', () => this.goToToday());
        this.elements.logoutButton.addEventListener('click', () => this.handleLogout());

        // Teacher Profile Modal
        this.elements.classesContainer.addEventListener('click', (e) => this.handleClassClick(e));
        document.querySelector('.close-button').addEventListener('click', () => this.closeModal());
        this.elements.teacherProfileModal.addEventListener('click', (e) => {
            if (e.target === this.elements.teacherProfileModal) this.closeModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.elements.teacherProfileModal.classList.contains('show')) {
                this.closeModal();
            }
        });

        // Touch/Swipe Events
        this.elements.classesContainer.addEventListener('touchstart', (e) => {
            this.state.touchStartX = e.changedTouches[0].screenX;
        });

        this.elements.classesContainer.addEventListener('touchend', (e) => {
            this.state.touchEndX = e.changedTouches[0].screenX;
            this.handleSwipe();
        });

        // Online/Offline Detection
        window.addEventListener('online', () => this.handleOnlineStatusChange(true));
        window.addEventListener('offline', () => this.handleOnlineStatusChange(false));

        // Battery API
        if ('getBattery' in navigator) {
            navigator.getBattery().then(battery => {
                this.updateBatteryLevel(battery.level * 100);
                battery.addEventListener('levelchange', () => {
                    this.updateBatteryLevel(battery.level * 100);
                });
            });
        }
    }

    async handleLogin() {
        const groupNumber = this.elements.loginGroupNumber.value.trim();
        
        if (!groupNumber) {
            this.showLoginMessage('Please enter a group number.', 'error');
            return;
        }

        // Validate group number format
        if (!this.isValidGroupNumber(groupNumber)) {
            this.showLoginMessage('Please enter a valid group number (e.g., IT-23-3)', 'error');
            return;
        }

        this.showLoading(true);
        
        try {
            // Simulate API call delay
            await new Promise(resolve => setTimeout(resolve, 800));
            
            // Save to state and localStorage
            this.state.currentGroup = groupNumber;
            localStorage.setItem('currentGroup', groupNumber);
            
            // Update UI
            this.elements.currentGroupInfo.textContent = `Student Group: ${groupNumber}`;
            this.elements.loginScreen.style.display = 'none';
            this.elements.scheduleScreen.style.display = 'flex';
            
            // Fetch data
            await this.fetchData();
            
            this.showAppNotification('Schedule loaded successfully!', 'success');
        } catch (error) {
            console.error('Login error:', error);
            this.showLoginMessage('Failed to load schedule. Please try again.', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    isValidGroupNumber(group) {
        // Basic validation: Format like IT-23-3, CS-24-1, etc.
        const pattern = /^[A-Z]{2,3}-\d{2}-\d$/;
        return pattern.test(group);
    }

    showLoginMessage(message, type = 'error') {
        this.elements.loginMessage.textContent = message;
        this.elements.loginMessage.className = 'login-message show';
        this.elements.loginMessage.style.backgroundColor = type === 'error' ? '#EF3340' : '#007A5E';
    }

    showLoading(show) {
        const buttonText = this.elements.loginButton.querySelector('.button-text');
        const spinner = this.elements.loginButton.querySelector('.spinner');
        
        if (show) {
            this.elements.loginButton.classList.add('loading');
            buttonText.style.visibility = 'hidden';
            spinner.style.display = 'inline-block';
            this.elements.loginButton.disabled = true;
        } else {
            this.elements.loginButton.classList.remove('loading');
            buttonText.style.visibility = 'visible';
            spinner.style.display = 'none';
            this.elements.loginButton.disabled = false;
        }
    }

    async fetchData() {
        this.showAppNotification('Loading schedule...', 'success');
        this.elements.loadingState.classList.remove('hidden');

        try {
            // Generate dynamic schedule based on group
            const scheduleData = await this.generateSchedule();
            const teachersData = await this.generateTeachers();
            
            this.state.allSchedules = scheduleData;
            this.state.teachers = teachersData;
            
            // Save to localStorage
            localStorage.setItem('scheduleData', JSON.stringify(scheduleData));
            localStorage.setItem('teachersData', JSON.stringify(teachersData));
            
            // Set current day to today
            const today = new Date().toLocaleString('en-US', { weekday: 'long' });
            const todayIndex = this.daysOfWeek.indexOf(today);
            this.state.currentDayIndex = todayIndex !== -1 ? todayIndex : 0;
            
            // Render
            this.renderDaySelector();
            this.renderSchedule();
            
        } catch (error) {
            console.error('Fetch error:', error);
            this.showAppNotification('Failed to load schedule. Using cached data.', 'error');
            
            // Try to load from localStorage
            this.loadFromLocalStorage();
        } finally {
            this.elements.loadingState.classList.add('hidden');
        }
    }

    async generateSchedule() {
        // Generate a realistic weekly schedule
        const group = this.state.currentGroup;
        const program = group.split('-')[0]; // Extract program code (IT, CS, EN)
        
        const scheduleTemplates = {
            'IT': this.getITSchedule,
            'CS': this.getCSSchedule,
            'EN': this.getEngineeringSchedule,
            'default': this.getDefaultSchedule
        };
        
        const generator = scheduleTemplates[program] || scheduleTemplates.default;
        return generator();
    }

    getITSchedule() {
        return [
            {
                "Day": "Monday",
                "Classes": [
                    { "ID": "CM001", "Name": "Applied Mathematics", "TeacherID": "T001", "Room": "A101", "StartTime": "08:00", "EndTime": "09:30" },
                    { "ID": "CM002", "Name": "Programming Fundamentals", "TeacherID": "T002", "Room": "Lab B203", "StartTime": "09:45", "EndTime": "11:15" },
                    { "ID": "CM003", "Name": "Database Systems", "TeacherID": "T003", "Room": "A102", "StartTime": "11:30", "EndTime": "13:00" },
                    { "ID": "CM004", "Name": "Network Infrastructure", "TeacherID": "T004", "Room": "C301", "StartTime": "14:00", "EndTime": "15:30" }
                ]
            },
            {
                "Day": "Tuesday",
                "Classes": [
                    { "ID": "CT001", "Name": "Web Development", "TeacherID": "T007", "Room": "Lab C101", "StartTime": "08:30", "EndTime": "10:00" },
                    { "ID": "CT002", "Name": "Operating Systems", "TeacherID": "T006", "Room": "B201", "StartTime": "10:15", "EndTime": "11:45" },
                    { "ID": "CT003", "Name": "Software Engineering", "TeacherID": "T005", "Room": "A103", "StartTime": "13:00", "EndTime": "14:30" }
                ]
            },
            {
                "Day": "Wednesday",
                "Classes": [
                    { "ID": "CW001", "Name": "Data Structures", "TeacherID": "T008", "Room": "A104", "StartTime": "09:00", "EndTime": "10:30" },
                    { "ID": "CW002", "Name": "Cybersecurity", "TeacherID": "T009", "Room": "B202", "StartTime": "10:45", "EndTime": "12:15" },
                    { "ID": "CW003", "Name": "Project Management", "TeacherID": "T010", "Room": "C302", "StartTime": "13:30", "EndTime": "15:00" }
                ]
            },
            {
                "Day": "Thursday",
                "Classes": [
                    { "ID": "CTH001", "Name": "Mobile Development", "TeacherID": "T007", "Room": "Lab C101", "StartTime": "08:00", "EndTime": "09:30" },
                    { "ID": "CTH002", "Name": "Cloud Computing", "TeacherID": "T004", "Room": "A105", "StartTime": "09:45", "EndTime": "11:15" },
                    { "ID": "CTH003", "Name": "IT Ethics", "TeacherID": "T001", "Room": "B204", "StartTime": "13:00", "EndTime": "14:30" }
                ]
            },
            {
                "Day": "Friday",
                "Classes": [
                    { "ID": "CF001", "Name": "Capstone Project", "TeacherID": "T005", "Room": "Lab B300", "StartTime": "09:00", "EndTime": "12:00" }
                ]
            },
            {
                "Day": "Saturday",
                "Classes": []
            },
            {
                "Day": "Sunday",
                "Classes": []
            }
        ];
    }

    async generateTeachers() {
        return [
            {
                "ID": "T001",
                "Name": "Dr. Lerato Mokoena",
                "Subject": "Mathematics",
                "Email": "lerato.m@mamelodi.ac.za",
                "Phone": "072 123 4567",
                "Bio": "PhD in Applied Mathematics with 15+ years teaching experience. Passionate about making math accessible.",
                "ImageUrl": "https://api.dicebear.com/7.x/avataaars/svg?seed=Lerato&backgroundColor=b6e3f4"
            },
            {
                "ID": "T002",
                "Name": "Mr. Sipho Dlamini",
                "Subject": "Programming",
                "Email": "sipho.d@mamelodi.ac.za",
                "Phone": "073 234 5678",
                "Bio": "Full-stack developer with 10 years industry experience. Loves teaching problem-solving through code.",
                "ImageUrl": "https://api.dicebear.com/7.x/avataaars/svg?seed=Sipho&backgroundColor=c0aede"
            },
            {
                "ID": "T003",
                "Name": "Ms. Thandiwe Nkosi",
                "Subject": "Database Systems",
                "Email": "thandiwe.n@mamelodi.ac.za",
                "Phone": "074 345 6789",
                "Bio": "Database architect specializing in SQL optimization and data modeling.",
                "ImageUrl": "https://api.dicebear.com/7.x/avataaars/svg?seed=Thandiwe&backgroundColor=ffdfbf"
            },
            {
                "ID": "T004",
                "Name": "Prof. Khumalo Sithole",
                "Subject": "Networking",
                "Email": "khumalo.s@mamelodi.ac.za",
                "Phone": "071 456 7890",
                "Bio": "CCIE certified with expertise in network security and infrastructure design.",
                "ImageUrl": "https://api.dicebear.com/7.x/avataaars/svg?seed=Khumalo&backgroundColor=d1d4f9"
            },
            {
                "ID": "T005",
                "Name": "Dr. Zola Mkhize",
                "Subject": "Software Engineering",
                "Email": "zola.m@mamelodi.ac.za",
                "Phone": "072 567 8901",
                "Bio": "Expert in agile methodologies and software project management.",
                "ImageUrl": "https://api.dicebear.com/7.x/avataaars/svg?seed=Zola&backgroundColor=ffd5dc"
            },
            {
                "ID": "T006",
                "Name": "Mr. Themba Nxumalo",
                "Subject": "Operating Systems",
                "Email": "themba.n@mamelodi.ac.za",
                "Phone": "073 678 9012",
                "Bio": "Specialist in Linux/Unix systems and virtualization technologies.",
                "ImageUrl": "https://api.dicebear.com/7.x/avataaars/svg?seed=Themba&backgroundColor=6c94c8"
            },
            {
                "ID": "T007",
                "Name": "Ms. Ayanda Ndlovu",
                "Subject": "Web Development",
                "Email": "ayanda.n@mamelodi.ac.za",
                "Phone": "074 789 0123",
                "Bio": "Full-stack web developer with expertise in modern JavaScript frameworks.",
                "ImageUrl": "https://api.dicebear.com/7.x/avataaars/svg?seed=Ayanda&backgroundColor=ffafb9"
            },
            {
                "ID": "T008",
                "Name": "Prof. Jabu Cele",
                "Subject": "Data Structures",
                "Email": "jabu.c@mamelodi.ac.za",
                "Phone": "071 890 1234",
                "Bio": "Algorithm specialist with focus on optimization and computational complexity.",
                "ImageUrl": "https://api.dicebear.com/7.x/avataaars/svg?seed=Jabu&backgroundColor=85e2d5"
            },
            {
                "ID": "T009",
                "Name": "Dr. Naledi Molefe",
                "Subject": "Cybersecurity",
                "Email": "naledi.m@mamelodi.ac.za",
                "Phone": "072 901 2345",
                "Bio": "Cybersecurity expert with certifications in ethical hacking and network defense.",
                "ImageUrl": "https://api.dicebear.com/7.x/avataaars/svg?seed=Naledi&backgroundColor=e8e1ef"
            },
            {
                "ID": "T010",
                "Name": "Mr. Bongani Zwane",
                "Subject": "Project Management",
                "Email": "bongani.z@mamelodi.ac.za",
                "Phone": "073 012 3456",
                "Bio": "PMP certified project manager with extensive IT project experience.",
                "ImageUrl": "https://api.dicebear.com/7.x/avataaars/svg?seed=Bongani&backgroundColor=9cd3ff"
            }
        ];
    }

    renderDaySelector() {
        this.elements.daySelector.innerHTML = '';
        
        this.daysOfWeek.forEach((day, index) => {
            const dayItem = document.createElement('div');
            dayItem.className = `day-item ${index === this.state.currentDayIndex ? 'active' : ''}`;
            dayItem.dataset.dayIndex = index;
            dayItem.textContent = day.substring(0, 3);
            dayItem.setAttribute('role', 'button');
            dayItem.setAttribute('aria-label', `View ${day} schedule`);
            this.elements.daySelector.appendChild(dayItem);
        });
    }

    renderSchedule() {
        const currentDaySchedule = this.state.allSchedules[this.state.currentDayIndex];
        this.elements.classesContainer.innerHTML = '';
        
        if (!currentDaySchedule || currentDaySchedule.Classes.length === 0) {
            this.elements.noClassesMessage.style.display = 'block';
            this.elements.sectionTitle.textContent = `${currentDaySchedule?.Day || 'Day'}'s Schedule`;
            return;
        }
        
        this.elements.noClassesMessage.style.display = 'none';
        this.elements.sectionTitle.textContent = `${currentDaySchedule.Day}'s Classes`;
        
        currentDaySchedule.Classes.forEach(cls => {
            const teacher = this.state.teachers.find(t => t.ID === cls.TeacherID) || {};
            const status = this.getClassStatus(cls);
            
            const card = document.createElement('div');
            card.className = `class-card ${status.class}`;
            card.dataset.teacherId = cls.TeacherID;
            card.setAttribute('role', 'button');
            card.setAttribute('tabindex', '0');
            card.innerHTML = `
                <div class="flex justify-between items-start mb-3">
                    <div class="class-time flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="12" cy="12" r="10"></circle>
                            <polyline points="12 6 12 12 16 14"></polyline>
                        </svg>
                        <span>${cls.StartTime} - ${cls.EndTime}</span>
                    </div>
                    ${this.createStatusBadge(status.type)}
                </div>
                <div class="class-name text-lg font-semibold text-gray-800 mb-2">${cls.Name}</div>
                <div class="class-details flex items-center gap-2 text-gray-600 mb-3">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                        <circle cx="12" cy="10" r="3"></circle>
                    </svg>
                    <span>${cls.Room}</span>
                </div>
                <div class="teacher-info flex items-center mt-4 pt-4 border-t border-dashed border-gray-200">
                    <img src="${teacher.ImageUrl || 'https://api.dicebear.com/7.x/avataaars/svg?seed=Teacher&backgroundColor=b6e3f4'}" 
                         alt="${teacher.Name || 'Teacher'}" 
                         class="w-10 h-10 rounded-full border-2 border-gray-300 mr-3">
                    <span class="text-gray-700 font-medium">${teacher.Name || 'Teacher Not Assigned'}</span>
                </div>
            `;
            
            // Add keyboard support
            card.addEventListener('keypress', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    this.showTeacherProfile(cls.TeacherID);
                }
            });
            
            this.elements.classesContainer.appendChild(card);
        });
        
        // Update current day display
        this.elements.currentDayDisplay.textContent = `${currentDaySchedule.Day}'s Schedule`;
    }

    getClassStatus(cls) {
        const now = new Date();
        const today = new Date().toLocaleString('en-US', { weekday: 'long' });
        const isToday = (this.daysOfWeek[this.state.currentDayIndex] === today);
        
        if (!isToday) {
            if (this.state.currentDayIndex < this.daysOfWeek.indexOf(today)) {
                return { type: 'completed', class: 'completed' };
            }
            return { type: 'upcoming', class: 'upcoming' };
        }
        
        const [startHour, startMinute] = cls.StartTime.split(':').map(Number);
        const [endHour, endMinute] = cls.EndTime.split(':').map(Number);
        
        const classStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), startHour, startMinute);
        const classEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), endHour, endMinute);
        
        if (now >= classStart && now < classEnd) {
            return { type: 'current', class: 'current-class' };
        } else if (now >= classEnd) {
            return { type: 'completed', class: 'completed' };
        } else {
            return { type: 'upcoming', class: 'upcoming' };
        }
    }

    createStatusBadge(status) {
        const badges = {
            current: `<div class="status-badge current" aria-label="Currently ongoing">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="12" cy="12" r="10"></circle>
                            <polygon points="10 8 16 12 10 16 10 8"></polygon>
                        </svg>
                        <span>Current</span>
                      </div>`,
            upcoming: `<div class="status-badge upcoming" aria-label="Upcoming class">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="12" cy="12" r="10"></circle>
                            <polyline points="12 6 12 12 16 14"></polyline>
                        </svg>
                        <span>Upcoming</span>
                       </div>`,
            completed: `<div class="status-badge completed" aria-label="Completed class">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                            <path d="m9 11 3 3L22 4"></path>
                        </svg>
                        <span>Completed</span>
                        </div>`
        };
        
        return badges[status] || '';
    }

    handleDayClick(event) {
        const dayItem = event.target.closest('.day-item');
        if (dayItem) {
            const newIndex = parseInt(dayItem.dataset.dayIndex);
            this.state.currentDayIndex = newIndex;
            this.renderDaySelector();
            this.renderSchedule();
            this.showAppNotification(`Viewing ${this.daysOfWeek[newIndex]}'s schedule`, 'success');
        }
    }

    handleSwipe() {
        const swipeThreshold = 50;
        
        if (this.state.touchEndX < this.state.touchStartX - swipeThreshold) {
            // Swipe left - next day
            if (this.state.currentDayIndex < this.daysOfWeek.length - 1) {
                this.state.currentDayIndex++;
                this.renderDaySelector();
                this.renderSchedule();
                this.showAppNotification(`Viewing ${this.daysOfWeek[this.state.currentDayIndex]}'s schedule`, 'success');
            }
        } else if (this.state.touchEndX > this.state.touchStartX + swipeThreshold) {
            // Swipe right - previous day
            if (this.state.currentDayIndex > 0) {
                this.state.currentDayIndex--;
                this.renderDaySelector();
                this.renderSchedule();
                this.showAppNotification(`Viewing ${this.daysOfWeek[this.state.currentDayIndex]}'s schedule`, 'success');
            }
        }
    }

    handleClassClick(event) {
        const classCard = event.target.closest('.class-card');
        if (classCard) {
            const teacherId = classCard.dataset.teacherId;
            if (teacherId) {
                this.showTeacherProfile(teacherId);
            }
        }
    }

    showTeacherProfile(teacherId) {
        const teacher = this.state.teachers.find(t => t.ID === teacherId);
        if (!teacher) {
            this.showAppNotification('Teacher information not available', 'error');
            return;
        }
        
        // Update modal content
        document.querySelector('.modal-teacher-image').src = teacher.ImageUrl;
        document.querySelector('.modal-teacher-image').alt = teacher.Name;
        document.querySelector('.modal-teacher-name').textContent = teacher.Name;
        document.querySelector('.modal-teacher-subject').textContent = teacher.Subject;
        document.querySelector('.modal-teacher-bio').textContent = teacher.Bio;
        document.getElementById('modal-teacher-email').textContent = teacher.Email;
        document.getElementById('modal-teacher-phone').textContent = teacher.Phone;
        
        // Show modal
        this.elements.teacherProfileModal.classList.add('show');
        document.body.style.overflow = 'hidden';
    }

    closeModal() {
        this.elements.teacherProfileModal.classList.remove('show');
        document.body.style.overflow = 'auto';
    }

    refreshSchedule() {
        this.showAppNotification('Refreshing schedule...', 'success');
        this.fetchData();
    }

    goToToday() {
        const today = new Date().toLocaleString('en-US', { weekday: 'long' });
        const todayIndex = this.daysOfWeek.indexOf(today);
        
        if (todayIndex !== -1 && todayIndex !== this.state.currentDayIndex) {
            this.state.currentDayIndex = todayIndex;
            this.renderDaySelector();
            this.renderSchedule();
            this.showAppNotification('Showing today\'s schedule', 'success');
        } else {
            this.showAppNotification('Already viewing today\'s schedule', 'info');
        }
    }

    handleLogout() {
        if (confirm('Are you sure you want to logout?')) {
            localStorage.removeItem('currentGroup');
            this.state.currentGroup = null;
            this.elements.scheduleScreen.style.display = 'none';
            this.elements.loginScreen.style.display = 'block';
            this.elements.loginGroupNumber.value = '';
            this.elements.loginGroupNumber.focus();
            this.showAppNotification('Logged out successfully', 'success');
        }
    }

    showAppNotification(message, type = 'success') {
        this.elements.appNotification.textContent = message;
        this.elements.appNotification.className = `notification ${type} show`;
        
        // Auto-hide after 3 seconds
        setTimeout(() => {
            this.elements.appNotification.classList.remove('show');
        }, 3000);
    }

    updateGreeting() {
        const hour = new Date().getHours();
        let greeting = "Good evening! 🌙";
        
        if (hour >= 5 && hour < 12) {
            greeting = "Good morning! 👋";
        } else if (hour >= 12 && hour < 18) {
            greeting = "Good afternoon! ☀️";
        }
        
        this.elements.greetingText.textContent = greeting;
    }

    updateCurrentDate() {
        const now = new Date();
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        this.elements.currentDate.textContent = now.toLocaleDateString('en-US', options);
    }

    updateTime() {
        const update = () => {
            const now = new Date();
            const timeString = now.toLocaleTimeString('en-US', { 
                hour: '2-digit', 
                minute: '2-digit',
                hour12: false 
            });
            this.elements.currentTimeStatus.textContent = timeString;
        };
        
        update();
        setInterval(update, 60000); // Update every minute
    }

    checkOnlineStatus() {
        this.state.isOnline = navigator.onLine;
        this.updateConnectionStatus();
    }

    handleOnlineStatusChange(isOnline) {
        this.state.isOnline = isOnline;
        this.updateConnectionStatus();
        
        if (isOnline) {
            this.showAppNotification('Back online! Syncing data...', 'success');
            this.elements.offlineIndicator.classList.remove('show');
            // Try to sync data if needed
            this.fetchData();
        } else {
            this.showAppNotification('You are offline. Using cached data.', 'warning');
            this.elements.offlineIndicator.classList.add('show');
        }
    }

    updateConnectionStatus() {
        const statusElement = this.elements.connectionStatus;
        if (this.state.isOnline) {
            statusElement.textContent = '📶 Online';
            statusElement.style.color = '#007A5E';
        } else {
            statusElement.textContent = '📶 Offline';
            statusElement.style.color = '#EF3340';
        }
    }

    updateBatteryLevel(level) {
        const batteryElement = document.getElementById('battery-level');
        batteryElement.textContent = `${Math.round(level)}%`;
        
        // Update battery icon color based on level
        if (level <= 20) {
            batteryElement.style.color = '#EF3340';
        } else if (level <= 50) {
            batteryElement.style.color = '#FFB612';
        } else {
            batteryElement.style.color = '#007A5E';
        }
    }

    loadFromLocalStorage() {
        try {
            const savedGroup = localStorage.getItem('currentGroup');
            if (savedGroup) {
                this.state.currentGroup = savedGroup;
                this.elements.loginGroupNumber.value = savedGroup;
                // Auto-login if valid group exists
                setTimeout(() => {
                    if (savedGroup && this.isValidGroupNumber(savedGroup)) {
                        this.handleLogin();
                    }
                }, 100);
            }
            
            // Load cached data
            const cachedSchedule = localStorage.getItem('scheduleData');
            const cachedTeachers = localStorage.getItem('teachersData');
            
            if (cachedSchedule) {
                this.state.allSchedules = JSON.parse(cachedSchedule);
            }
            
            if (cachedTeachers) {
                this.state.teachers = JSON.parse(cachedTeachers);
            }
        } catch (error) {
            console.error('Failed to load from localStorage:', error);
        }
    }

    setupPeriodicUpdates() {
        // Update greeting every hour
        setInterval(() => this.updateGreeting(), 3600000);
        
        // Update date at midnight
        setInterval(() => {
            if (new Date().getHours() === 0 && new Date().getMinutes() === 0) {
                this.updateCurrentDate();
            }
        }, 60000);
        
        // Auto-refresh schedule every 15 minutes if online
        setInterval(() => {
            if (this.state.isOnline && this.state.currentGroup) {
                this.fetchData();
            }
        }, 900000);
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new MamelodiScheduleApp();
});