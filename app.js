// State management & LocalStorage keys
const STORAGE_KEY = 'faq-generator-session';

const DEFAULT_ITEMS = [
  {
    id: 'item-1',
    summary: 'What is Xfinity same-day WiFi?',
    content: '<p>Xfinity same-day WiFi is a new option that allows eligible new Xfinity Internet customers to receive an Xfinity Gateway the same day they sign-up for service in select markets or pick one up at an Xfinity Store the same day. Once the Gateway is received, customers can self-install and activate internet service through the Xfinity app.</p>',
    openByDefault: false
  },
  {
    id: 'item-2',
    summary: 'How does same-day Gateway delivery work?',
    content: '<p>The process is designed to be simple:</p><ol><li>Sign up for Xfinity Internet online.</li><li>If available at your address, select same-day Gateway delivery.</li><li>Receive your Gateway at your doorstep.</li><li>Activate service through the Xfinity app.</li></ol>',
    openByDefault: false
  },
  {
    id: 'item-3',
    summary: 'Can I use Xfinity WiFi before my Gateway arrives?',
    content: '<p>Yes. New Xfinity customers can access Xfinity\'s network of more than 23 million secure WiFi hotspots immediately after signing up, even before receiving their Xfinity Gateway.</p>',
    openByDefault: false
  }
];

// Embedded FAQ assets (matching faq.html template exactly)
// KEEP IN SYNC WITH: #faq original styles in style.css to prevent drift
const TEMPLATE_STYLE = `<style>
  #faq details {
    border: 1px solid #ddd;
    border-radius: 4px;
    margin-bottom: 10px;
    overflow: hidden;
  }

  #faq summary {
    font-weight: bold;
    padding: 15px;
    cursor: pointer;
    background-color: #f8f9fa;
    list-style: none;
    position: relative;
    transition: background-color 0.3s ease;
  }

  #faq summary::-webkit-details-marker {
    display: none;
  }

  #faq summary:hover {
    background-color: #eee;
  }

  #faq summary:focus-visible {
    outline: 2px dashed #000;
    outline-offset: -2px;
    box-shadow: inset 0 0 0 4px #fff;
  }

  #faq summary:focus:not(:focus-visible) {
    outline: none;
  }

  #faq summary h2::after {
    content: "+";
    position: absolute;
    right: 15px;
    transition: transform 0.3s ease;
  }

  #faq details[open] summary h2::after {
    content: "-";
    transform: rotate(180deg);
  }

  #faq details .content-wrapper {
    display: grid;
    grid-template-rows: 0fr;
    transition: grid-template-rows 0.3s ease-in-out;
  }

  #faq details.is-open .content-wrapper {
    grid-template-rows: 1fr;
  }

  #faq .content {
    overflow: hidden;
    padding: 0 15px;
    transition: padding 0.3s ease-in-out;
  }

  #faq details.is-open .content {
    padding: 15px;
  }

  #faq h2 {
    margin: 0;
    font-size: 1rem;
  }

  #faq ul, #faq ol {
    margin: 10px 0 0 20px;
    padding: 0;
  }

  #faq li {
    margin-bottom: 5px;
  }

  #faq p {
    margin-bottom: 10px;
  }

  #faq p:last-child {
    margin-bottom: 0;
  }
</style>`;

const TEMPLATE_SCRIPT = `<script>
  document.querySelectorAll("#faq details").forEach((el) => {
    const summary = el.querySelector("summary");
    summary.setAttribute("aria-expanded", el.open ? "true" : "false");
    
    summary.addEventListener("click", (e) => {
      e.preventDefault();
      const willOpen = !el.open;
      summary.setAttribute("aria-expanded", willOpen ? "true" : "false");
      if (el.open) {
        el.classList.remove("is-open");
        setTimeout(() => {
          el.open = false;
        }, 300);
      } else {
        el.open = true;
        requestAnimationFrame(() => {
          el.classList.add("is-open");
        });
      }
    });
  });
</script>`;

let items = [];

// DOM References
const itemsList = document.getElementById('items-list');
const btnAddItem = document.getElementById('btn-add-item');
const btnClearSession = document.getElementById('btn-clear-session');
const btnGenerate = document.getElementById('btn-generate');
const codeDrawer = document.getElementById('code-drawer');
const btnCloseDrawer = document.getElementById('btn-close-drawer');
const codeOutput = document.getElementById('code-output');
const btnCopyCode = document.getElementById('btn-copy-code');
const copyBtnText = document.getElementById('copy-btn-text');
const previewFaqSection = document.getElementById('faq');

const chkAllOpen = document.getElementById('chk-all-open');
const chkFaqSchema = document.getElementById('chk-faq-schema');
const previewDevice = document.querySelector('.preview-device');
const deviceBtns = document.querySelectorAll('.device-btn');

// Initialize application
function init() {
  loadSession();
  
  if (chkFaqSchema) {
    const schemaEnabled = localStorage.getItem('faq-generator-schema-enabled') !== 'false';
    chkFaqSchema.checked = schemaEnabled;
  }
  
  renderEditor();
  renderPreview();
  setupEventListeners();
}

// Load session from localStorage
function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      items = JSON.parse(raw);
    } else {
      items = structuredClone(DEFAULT_ITEMS);
      saveSession();
    }
  } catch (err) {
    console.error('Failed to load session from localStorage', err);
    items = structuredClone(DEFAULT_ITEMS);
  }
}

// Save session to localStorage
function saveSession() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.error('Failed to save session to localStorage', err);
  }
}

// Generate unique ID
function generateId() {
  return 'item-' + Math.random().toString(36).substring(2, 9);
}

// Save & Sync current text editing state (without re-rendering inputs to preserve cursor position)
function syncItemField(id, field, value) {
  const item = items.find(i => i.id === id);
  if (item) {
    item[field] = value;
    saveSession();
    renderPreview();
  }
}

// Render the editor cards list
function renderEditor() {
  itemsList.innerHTML = '';
  
  items.forEach((item, index) => {
    const card = document.createElement('div');
    card.className = 'item-card';
    card.dataset.id = item.id;
    card.setAttribute('draggable', 'false');
    
    // Drag initiation control (cancels drag if it starts inside inputs/textareas to allow text selection)
    card.addEventListener('dragstart', (e) => {
      const isInput = e.target.closest('input, textarea, [contenteditable="true"], button, svg');
      if (isInput) {
        e.preventDefault();
        return;
      }
      card.classList.add('dragging');
      itemsList.classList.add('dragging-active');
      e.dataTransfer.setData('text/plain', item.id);
    });
    
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      itemsList.classList.remove('dragging-active');
      syncDragOrder();
      renderEditor();
    });
    
    // Header controls
    const isFirst = index === 0;
    const isLast = index === items.length - 1;
    
    card.innerHTML = `
      <div class="card-header">
        <div class="card-title-area">
          <svg class="drag-handle-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/>
            <circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>
          </svg>
          <span class="card-index">Item #${index + 1}</span>
        </div>
        <div class="card-controls">
          <button class="control-btn btn-up" title="Move Up" ${isFirst ? 'disabled' : ''}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>
          </button>
          <button class="control-btn btn-down" title="Move Down" ${isLast ? 'disabled' : ''}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </button>
          <button class="control-btn btn-danger btn-delete" title="Delete Item">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </div>
      </div>
      
      <div class="field-group">
        <label>Summary / Question</label>
        <input type="text" class="input-text input-summary" value="${escapeHtmlAttribute(item.summary)}" placeholder="e.g. What is same-day WiFi?">
      </div>
      
      <div class="field-group">
        <label>Content / Answer</label>
        <div class="rich-textarea-container">
          <div class="editor-toolbar">
            <button class="tb-btn" data-command="bold" title="Bold">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg>
            </button>
            <button class="tb-btn" data-command="italic" title="Italic">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg>
            </button>
            <button class="tb-btn" data-command="insertUnorderedList" title="Bullet List">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>
            </button>
            <button class="tb-btn" data-command="insertOrderedList" title="Numbered List">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><path d="M4 6H5v4M4 10h2M4 16h2.5c.8 0 1.5-.7 1.5-1.5a1.5 1.5 0 0 0-3 0M4 22h3"/></svg>
            </button>
            <button class="tb-btn" data-command="createLink" title="Insert Link">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
            </button>
            <button class="tb-btn" data-command="insertImage" title="Insert Image Link">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            </button>
            <button class="tb-btn" data-command="removeFormat" title="Clear Formatting">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="12" y2="14"/><line x1="12" y1="20" x2="18" y2="14"/><path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h8"/><path d="M18 4v5M6 8l4 4M10 8L6 12"/></svg>
            </button>
          </div>
          <div class="rich-textarea" contenteditable="true" placeholder="Enter paragraph text, paste HTML copy, or use the formatting toolbar.">${item.content}</div>
        </div>
      </div>

      <div class="card-open-option">
        <label class="card-checkbox-label">
          <input type="checkbox" class="chk-open-default" ${item.openByDefault ? 'checked' : ''} />
          <span>Open by default</span>
        </label>
      </div>
    `;
    
    // Attach live keystroke change sync to avoid full list re-renders
    const summaryInput = card.querySelector('.input-summary');
    summaryInput.addEventListener('input', (e) => {
      syncItemField(item.id, 'summary', e.target.value);
    });
    
    const richTextarea = card.querySelector('.rich-textarea');
    richTextarea.addEventListener('input', (e) => {
      // Clean up empty paragraphs if browser inserts empty lines
      let innerHTML = e.target.innerHTML;
      if (innerHTML === '<br>' || innerHTML === '<div><br></div>') {
        innerHTML = '';
        e.target.innerHTML = '';
      }
      syncItemField(item.id, 'content', innerHTML);
    });

    // Handle paste to preserve formatted copy cleaner, but allowing standard images/tables
    richTextarea.addEventListener('paste', (e) => {
      // By default contenteditable paste lets HTML in.
      // We let standard paste happen, which satisfies "paste HTML/images whatever into it that comes from copy".
      // We schedule a sync immediately after paste.
      setTimeout(() => {
        syncItemField(item.id, 'content', richTextarea.innerHTML);
      }, 0);
    });

    // Formatting Toolbar buttons click handler
    const toolbar = card.querySelector('.editor-toolbar');
    toolbar.addEventListener('click', (e) => {
      const button = e.target.closest('.tb-btn');
      if (!button) return;
      
      e.preventDefault(); // Keep focus on contenteditable
      
      const cmd = button.dataset.command;
      richTextarea.focus();
      
      // Note: document.execCommand is deprecated, but remains the standard API for simple vanilla contenteditable editing toolbar actions in modern browsers.
      if (cmd === 'createLink') {
        const url = prompt('Enter the Link URL:');
        if (url) {
          document.execCommand(cmd, false, url);
        }
      } else if (cmd === 'insertImage') {
        const url = prompt('Enter the Image URL:');
        if (url) {
          document.execCommand(cmd, false, url);
        }
      } else {
        document.execCommand(cmd, false, null);
      }
      
      // Update state and preview
      syncItemField(item.id, 'content', richTextarea.innerHTML);
    });
    
    const chkOpenDefault = card.querySelector('.chk-open-default');
    chkOpenDefault.addEventListener('change', (e) => {
      item.openByDefault = e.target.checked;
      saveSession();
      animatePreviewItem(item.id, e.target.checked);
      updateGlobalCheckbox();
    });

    // Control events (Move up/down/delete)
    card.querySelector('.btn-up').addEventListener('click', () => {
      moveItem(index, index - 1);
    });
    card.querySelector('.btn-down').addEventListener('click', () => {
      moveItem(index, index + 1);
    });
    card.querySelector('.btn-delete').addEventListener('click', () => {
      deleteItem(item.id, card);
    });
    
    // Toggle draggable state based on mouse hover/interaction over the header handle
    const header = card.querySelector('.card-header');
    
    header.addEventListener('mouseenter', () => {
      const activeEl = document.activeElement;
      const isInputFocused = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable);
      if (!isInputFocused) {
        card.setAttribute('draggable', 'true');
      }
    });
    
    header.addEventListener('mouseleave', () => {
      card.setAttribute('draggable', 'false');
    });
    
    const handlePointerDown = (e) => {
      const onHeader = !!e.target.closest('.card-header');
      const onControl = !!e.target.closest('input, textarea, [contenteditable="true"], .control-btn, .tb-btn');
      card.setAttribute('draggable', (onHeader && !onControl).toString());
    };
    card.addEventListener('mousedown', handlePointerDown);
    card.addEventListener('touchstart', handlePointerDown, { passive: true });

    // When cursor enters or focuses input fields/textareas, explicitly disable dragging
    const interactiveElements = card.querySelectorAll('input, textarea, [contenteditable="true"], .control-btn, .tb-btn, .chk-open-default');
    interactiveElements.forEach(el => {
      el.addEventListener('mouseenter', () => {
        card.setAttribute('draggable', 'false');
      });
      el.addEventListener('focus', () => {
        card.setAttribute('draggable', 'false');
      });
    });
    
    itemsList.appendChild(card);
  });

  updateGlobalCheckbox();
}

// Move item inside state array
function moveItem(fromIndex, toIndex) {
  if (toIndex < 0 || toIndex >= items.length) return;
  const element = items[fromIndex];
  items.splice(fromIndex, 1);
  items.splice(toIndex, 0, element);
  saveSession();
  renderEditor();
  renderPreview();
}

// Delete item from state array (triggers smooth CSS height-collapse animation first)
function deleteItem(id, cardEl) {
  showCustomDialog({
    title: 'Delete Accordion Item',
    message: 'Are you sure you want to delete this accordion item? This action will remove the card and update the preview.'
  }).then((confirmed) => {
    if (confirmed) {
      if (cardEl) {
        cardEl.classList.add('removing');
        setTimeout(() => {
          performDeletion(id);
        }, 250);
      } else {
        performDeletion(id);
      }
    }
  });
}

function performDeletion(id) {
  const index = items.findIndex(item => item.id === id);
  if (index !== -1) {
    items.splice(index, 1);
    saveSession();
    renderEditor();
    renderPreview();
  }
}

// Render the preview accordion elements
function renderPreview() {
  const detailsElements = previewFaqSection.querySelectorAll('details');
  
  if (items.length === 0) {
    previewFaqSection.innerHTML = '<div style="padding: 30px; text-align: center; color: #64748b; font-style: italic;">No items added yet. Click "Add Accordion Item" to start.</div>';
    return;
  }
  
  // Check if the DOM preview elements match the exact state items in count and order
  const currentIds = Array.from(detailsElements).map(el => el.dataset.id);
  const stateIds = items.map(item => item.id);
  const orderMatches = currentIds.length === stateIds.length && currentIds.every((id, idx) => id === stateIds[idx]);
  
  // If the count and order matches, update in-place to avoid rebuilding the DOM (preserves open state and focus)
  if (orderMatches) {
    items.forEach((item, index) => {
      const details = detailsElements[index];
      const summaryH2 = details.querySelector('summary h2');
      const contentDiv = details.querySelector('.content');
      
      const newSummary = item.summary || 'Untitled Accordion Item';
      if (summaryH2.textContent !== newSummary) {
        summaryH2.textContent = newSummary;
      }
      
      const newContent = item.content || '<p style="color: #94a3b8; font-style: italic;">Empty content</p>';
      if (contentDiv.innerHTML !== newContent) {
        contentDiv.innerHTML = newContent;
      }
    });
    return;
  }
  
  // If the count does not match or order changes (add/delete/reorder), do a full render but preserve open states
  const openIds = new Set(
    Array.from(previewFaqSection.querySelectorAll('details.is-open, details[open]'))
      .map(el => el.dataset.id)
  );
  
  const performRender = () => {
    previewFaqSection.innerHTML = '';
    
    items.forEach((item) => {
      const isOpen = openIds.has(item.id) || item.openByDefault;
      const details = document.createElement('details');
      details.dataset.id = item.id;
      details.style.viewTransitionName = `faq-item-${item.id}`;
      if (isOpen) {
        details.open = true;
        details.className = 'is-open';
      }
      
      details.innerHTML = `
        <summary>
          <h2>${escapeHtml(item.summary || 'Untitled Accordion Item')}</h2>
        </summary>
        <div class="content-wrapper">
          <div class="content">
            ${item.content || '<p style="color: #94a3b8; font-style: italic;">Empty content</p>'}
          </div>
        </div>
      `;
      previewFaqSection.appendChild(details);
    });
    
    // Re-bind click event listeners to details elements for animations to work inside preview
    bindAccordionTransitions();
  };

  // Perform render with View Transitions if supported by browser
  if (document.startViewTransition) {
    document.startViewTransition(() => {
      performRender();
    });
  } else {
    performRender();
  }
}

// Animate a single preview accordion item open or closed using the template JS sequence
function animatePreviewItem(itemId, shouldOpen) {
  const el = previewFaqSection.querySelector(`details[data-id="${itemId}"]`);
  if (!el) return;
  const summary = el.querySelector("summary");
  if (shouldOpen && !el.open) {
    el.open = true;
    if (summary) summary.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => el.classList.add('is-open'));
  } else if (!shouldOpen && el.open) {
    el.classList.remove('is-open');
    if (summary) summary.setAttribute("aria-expanded", "false");
    setTimeout(() => { el.open = false; }, 300);
  }
}

// Bind smooth height transition script to details elements
function bindAccordionTransitions() {
  previewFaqSection.querySelectorAll("details").forEach((el) => {
    const summary = el.querySelector("summary");
    if (summary) {
      summary.setAttribute("aria-expanded", el.open ? "true" : "false");
    }
    
    summary.addEventListener("click", (e) => {
      e.preventDefault();
      const willOpen = !el.open;
      if (summary) summary.setAttribute("aria-expanded", willOpen ? "true" : "false");
      if (el.open) {
        el.classList.remove("is-open");
        setTimeout(() => {
          el.open = false;
        }, 300);
      } else {
        el.open = true;
        requestAnimationFrame(() => {
          el.classList.add("is-open");
        });
      }
    });
  });
}

// Update global "open all" checkbox state (checked / unchecked / indeterminate)
function updateGlobalCheckbox() {
  if (!chkAllOpen) return;
  const openCount = items.filter(i => i.openByDefault).length;
  if (openCount === 0) {
    chkAllOpen.checked = false;
    chkAllOpen.indeterminate = false;
  } else if (openCount === items.length) {
    chkAllOpen.checked = true;
    chkAllOpen.indeterminate = false;
  } else {
    chkAllOpen.checked = false;
    chkAllOpen.indeterminate = true;
  }
}

// Sync items array by current DOM node order during active dragging
function syncDragOrder() {
  const cards = [...itemsList.querySelectorAll('.item-card')];
  const newOrder = cards.map(c => items.find(i => i.id === c.dataset.id)).filter(Boolean);
  items = newOrder;
  saveSession();
  renderPreview();
}

// Sync items array order during dragover to update visual preview (without expensive disk writes)
function syncDragOrderPreview() {
  const cards = [...itemsList.querySelectorAll('.item-card')];
  const newOrder = cards.map(c => items.find(i => i.id === c.dataset.id)).filter(Boolean);
  items = newOrder;
  renderPreview();
}

// Setup event listeners for overall editor actions
function setupEventListeners() {
  // Drag & drop container re-order handler
  itemsList.addEventListener('dragover', (e) => {
    e.preventDefault();
    const draggingElement = document.querySelector('.dragging');
    if (!draggingElement) return;
    
    const siblings = [...itemsList.querySelectorAll('.item-card:not(.dragging)')];
    
    // Locate the sibling next to cursor target
    const nextSibling = siblings.find(sibling => {
      const box = sibling.getBoundingClientRect();
      const offset = e.clientY - box.top - box.height / 2;
      return offset < 0;
    });
    
    if (nextSibling) {
      if (draggingElement.nextSibling !== nextSibling) {
        itemsList.insertBefore(draggingElement, nextSibling);
        syncDragOrderPreview();
      }
    } else {
      if (itemsList.lastElementChild !== draggingElement) {
        itemsList.appendChild(draggingElement);
        syncDragOrderPreview();
      }
    }
  });

  chkAllOpen.addEventListener('change', () => {
    const val = chkAllOpen.checked;
    items.forEach(item => { item.openByDefault = val; });
    saveSession();
    renderEditor();
    items.forEach(item => animatePreviewItem(item.id, val));
  });

  if (chkFaqSchema) {
    chkFaqSchema.addEventListener('change', () => {
      localStorage.setItem('faq-generator-schema-enabled', chkFaqSchema.checked);
      if (codeDrawer && codeDrawer.open) {
        generateOutputCode();
      }
    });
  }

  btnAddItem.addEventListener('click', () => {
    const newItem = {
      id: generateId(),
      summary: '',
      content: '',
      openByDefault: false
    };
    items.push(newItem);
    saveSession();
    renderEditor();
    renderPreview();
    
    // Focus the new item's summary input
    const lastCard = itemsList.lastElementChild;
    if (lastCard) {
      const input = lastCard.querySelector('.input-summary');
      if (input) input.focus();
    }
  });
  
  btnClearSession.addEventListener('click', () => {
    showCustomDialog({
      title: 'Reset Session',
      message: 'Are you sure you want to clear your current session? This will restore the default 3 template Q&As and clear custom edits.'
    }).then((confirmed) => {
      if (confirmed) {
        items = structuredClone(DEFAULT_ITEMS);
        saveSession();
        renderEditor();
        renderPreview();
      }
    });
  });
  
  btnGenerate.addEventListener('click', () => {
    generateOutputCode();
    codeDrawer.showModal();
  });
  
  btnCopyCode.addEventListener('click', () => {
    const code = codeOutput.textContent;
    navigator.clipboard.writeText(code).then(() => {
      // Toggle button states to show feedback
      copyBtnText.textContent = 'Copied!';
      btnCopyCode.classList.add('btn-success');
      btnCopyCode.querySelector('.copy-icon').classList.add('hidden');
      btnCopyCode.querySelector('.check-icon').classList.remove('hidden');
      
      setTimeout(() => {
        copyBtnText.textContent = 'Copy Code';
        btnCopyCode.classList.remove('btn-success');
        btnCopyCode.querySelector('.copy-icon').classList.remove('hidden');
        btnCopyCode.querySelector('.check-icon').classList.add('hidden');
      }, 2000);
    }).catch(err => {
      console.error('Failed to copy to clipboard', err);
      showCustomDialog({
        title: 'Copy Failed',
        message: 'Could not copy code automatically. Please select the code and copy it manually.',
        type: 'alert'
      });
    });
  });

  btnCloseDrawer.addEventListener('click', () => codeDrawer.close());

  // Device selectors resizing preview
  deviceBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      deviceBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      const device = btn.dataset.device;
      previewDevice.className = 'preview-device ' + device;
    });
  });

}

// Generate the final output file HTML contents (also draws line numbers in the IDE chrome)
function generateOutputCode() {
  let sectionsHTML = '';
  
  items.forEach((item) => {
    const formattedContent = item.content
      ? item.content.trim().split('\n').map(line => '        ' + line.trim()).join('\n')
      : '        <p></p>';

    const detailsAttrs = item.openByDefault ? ' open class="is-open"' : '';

    sectionsHTML += `  <details${detailsAttrs}>
    <summary>
      <h2>${escapeHtml(item.summary || '')}</h2>
    </summary>
    <div class="content-wrapper">
      <div class="content">
${formattedContent}
      </div>
    </div>
  </details>\n\n`;
  });

  let schemaScript = '';
  if (chkFaqSchema && chkFaqSchema.checked && items.length > 0) {
    const faqSchema = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      'mainEntity': items.map((item) => ({
        '@type': 'Question',
        'name': item.summary || '',
        'acceptedAnswer': {
          '@type': 'Answer',
          'text': item.content || ''
        }
      }))
    };
    const schemaJSON = JSON.stringify(faqSchema, null, 2).replace(/</g, '\\u003c');
    schemaScript = `\n\n<script type="application/ld+json">\n${schemaJSON}\n</script>`;
  }

  // Constructing full static single-file HTML output structure
  const outputCode = `${TEMPLATE_STYLE}

<section id="faq">
${sectionsHTML.trimEnd()}
</section>

${TEMPLATE_SCRIPT}${schemaScript}`;

  codeOutput.textContent = outputCode;

  // Add line numbers inside the IDE drawer panel
  const lines = outputCode.split('\n');
  const lineNumbersCol = document.querySelector('.line-numbers');
  if (lineNumbersCol) {
    lineNumbersCol.textContent = lines.map((_, i) => i + 1).join('\n');
  }
}

// Show custom dialog modal (replaces native alert/confirm)
function showCustomDialog({ title, message, type = 'confirm', confirmText = 'Confirm', cancelText = 'Cancel' }) {
  return new Promise((resolve) => {
    const dialog = document.getElementById('confirm-dialog');
    const titleEl = document.getElementById('confirm-title');
    const subtitleEl = document.getElementById('confirm-subtitle');
    const messageEl = document.getElementById('confirm-message');
    const btnCancel = document.getElementById('btn-confirm-cancel');
    const btnSubmit = document.getElementById('btn-confirm-submit');
    
    if (!dialog || !titleEl || !subtitleEl || !messageEl || !btnCancel || !btnSubmit) {
      if (type === 'alert') {
        alert(message);
        resolve(true);
      } else {
        resolve(confirm(message));
      }
      return;
    }

    titleEl.textContent = title;
    
    if (type === 'alert') {
      subtitleEl.textContent = 'System Alert';
      btnCancel.classList.add('hidden');
      btnSubmit.textContent = confirmText || 'OK';
      btnSubmit.className = 'btn btn-primary btn-sm';
    } else {
      subtitleEl.textContent = 'Action confirmation required';
      btnCancel.classList.remove('hidden');
      btnCancel.textContent = cancelText;
      btnSubmit.textContent = confirmText;
      
      const isDestructive = title.toLowerCase().includes('delete') || 
                            title.toLowerCase().includes('clear') || 
                            title.toLowerCase().includes('reset');
      btnSubmit.className = isDestructive ? 'btn btn-destructive btn-sm' : 'btn btn-primary btn-sm';
    }
    
    messageEl.textContent = message;
    
    const cleanup = (value) => {
      btnSubmit.replaceWith(btnSubmit.cloneNode(true));
      btnCancel.replaceWith(btnCancel.cloneNode(true));
      dialog.close();
      resolve(value);
    };
    
    const activeSubmit = document.getElementById('btn-confirm-submit');
    const activeCancel = document.getElementById('btn-confirm-cancel');
    
    activeSubmit.addEventListener('click', () => cleanup(true));
    activeCancel.addEventListener('click', () => cleanup(false));
    dialog.oncancel = () => cleanup(false);
    
    dialog.showModal();
  });
}

// Utilities for HTML escaping
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeHtmlAttribute(str) {
  if (!str) return '';
  return str.replace(/"/g, '&quot;');
}

// Run app
window.addEventListener('DOMContentLoaded', init);
