(() => {
  const socket = io();

  // DOM refs
  const nicknameScreen = document.getElementById('nickname-screen');
  const chatScreen = document.getElementById('chat-screen');
  const nicknameInput = document.getElementById('nickname-input');
  const joinBtn = document.getElementById('join-btn');
  const nicknameError = document.getElementById('nickname-error');
  const landingCount = document.getElementById('landing-online-count');
  const messagesDiv = document.getElementById('messages');
  const messageForm = document.getElementById('message-form');
  const messageInput = document.getElementById('message-input');
  const onlineList = document.getElementById('online-list');
  const onlineCount = document.getElementById('online-count');
  const mobileCount = document.getElementById('mobile-online-count');
  const typingIndicator = document.getElementById('typing-indicator');
  const typingText = document.getElementById('typing-text');
  const leaveBtn = document.getElementById('leave-btn');
  const sidebarToggle = document.getElementById('sidebar-toggle');
  const sidebar = document.getElementById('sidebar');

  let myNickname = '';
  let myColor = '';
  let typingTimeout = null;
  let isTyping = false;
  const typingUsers = new Set();

  // ===== NICKNAME FLOW =====
  function joinChat() {
    const nick = nicknameInput.value.trim();
    if (!nick) return;
    joinBtn.disabled = true;
    nicknameError.textContent = '';

    socket.emit('set-nickname', nick, (res) => {
      joinBtn.disabled = false;
      if (res.success) {
        myNickname = nick;
        myColor = res.color;
        nicknameScreen.classList.remove('active');
        chatScreen.classList.add('active');
        messageInput.focus();
        addSystemMsg(`Welcome to the chat, ${myNickname}! 🎉`);
      } else {
        nicknameError.textContent = res.error;
        nicknameInput.focus();
      }
    });
  }

  joinBtn.addEventListener('click', joinChat);
  nicknameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') joinChat();
  });

  // ===== MESSAGING =====
  messageForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = messageInput.value.trim();
    if (!text) return;
    socket.emit('chat-message', text);
    messageInput.value = '';
    socket.emit('stop-typing');
    isTyping = false;
  });

  socket.on('chat-message', (data) => {
    addMessage(data);
  });

  function addMessage(data) {
    const isOwn = data.nickname === myNickname;
    const div = document.createElement('div');
    div.className = 'msg' + (isOwn ? ' own' : '');

    const time = new Date(data.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    div.innerHTML = `
      <div class="msg-header">
        <span class="msg-nick" style="color:${data.color}">${escapeHtml(data.nickname)}</span>
        <span class="msg-time">${time}</span>
      </div>
      <div class="msg-body">${escapeHtml(data.text)}</div>
    `;
    messagesDiv.appendChild(div);
    scrollToBottom();
  }

  function addSystemMsg(text) {
    const div = document.createElement('div');
    div.className = 'msg-system';
    div.textContent = text;
    messagesDiv.appendChild(div);
    scrollToBottom();
  }

  function scrollToBottom() {
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
  }

  // ===== ONLINE USERS =====
  socket.on('online-users', (users) => {
    const count = users.length;
    onlineCount.textContent = count;
    mobileCount.textContent = count;
    landingCount.textContent = count;

    onlineList.innerHTML = '';
    users.forEach((u) => {
      const li = document.createElement('li');
      li.innerHTML = `
        <span class="user-dot" style="background:${u.color}"></span>
        <span>${escapeHtml(u.nickname)}</span>
        ${u.nickname === myNickname ? '<span class="you-badge">you</span>' : ''}
      `;
      onlineList.appendChild(li);
    });
  });

  socket.on('user-joined', (data) => {
    if (data.nickname !== myNickname) {
      addSystemMsg(`${data.nickname} joined the chat ✨`);
    }
  });

  socket.on('user-left', (data) => {
    addSystemMsg(`${data.nickname} left the chat 👋`);
    typingUsers.delete(data.nickname);
    updateTypingUI();
  });

  // ===== TYPING INDICATOR =====
  messageInput.addEventListener('input', () => {
    if (!isTyping) {
      isTyping = true;
      socket.emit('typing');
    }
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
      isTyping = false;
      socket.emit('stop-typing');
    }, 1500);
  });

  socket.on('user-typing', (data) => {
    typingUsers.add(data.nickname);
    updateTypingUI();
  });

  socket.on('user-stop-typing', (data) => {
    typingUsers.delete(data.nickname);
    updateTypingUI();
  });

  function updateTypingUI() {
    if (typingUsers.size === 0) {
      typingIndicator.classList.add('hidden');
    } else {
      typingIndicator.classList.remove('hidden');
      const names = Array.from(typingUsers);
      if (names.length === 1) {
        typingText.textContent = `${names[0]} is typing`;
      } else if (names.length === 2) {
        typingText.textContent = `${names[0]} and ${names[1]} are typing`;
      } else {
        typingText.textContent = 'Several people are typing';
      }
    }
  }

  // ===== LEAVE =====
  leaveBtn.addEventListener('click', () => {
    socket.disconnect();
    location.reload();
  });

  // ===== MOBILE SIDEBAR =====
  sidebarToggle.addEventListener('click', () => {
    sidebar.classList.toggle('open');
  });

  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 768 && sidebar.classList.contains('open')) {
      if (!sidebar.contains(e.target) && e.target !== sidebarToggle && !sidebarToggle.contains(e.target)) {
        sidebar.classList.remove('open');
      }
    }
  });

  // ===== UTIL =====
  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }
})();
