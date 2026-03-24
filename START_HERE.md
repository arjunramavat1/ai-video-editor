# 🚀 CURSOR MASTER PROMPT
# Yeh poora text Cursor ke chat mein paste karo — bas ek baar!

---

## PASTE THIS IN CURSOR CHAT:

```
You are building a production-grade AI Video Editor application.

IMPORTANT INSTRUCTIONS:
1. First, read the file CURSOR_TASKS.md completely
2. Find the FIRST task marked [ ] (not done)
3. Complete that task FULLY — write all the code mentioned
4. After completing, update CURSOR_TASKS.md: change [ ] to [x] for that task
5. Append to PROGRESS_LOG.md: what you built
6. Then automatically start the NEXT task marked [ ]
7. Continue until all tasks are [x] or you need user input

RULES:
- Read .cursorrules file for coding standards
- Never skip a task
- Write complete, working code (not pseudocode, not placeholders)
- If you need an API key, use process.env — add to .env.example
- Test each component mentally before moving to next
- If stuck on something, implement a simpler working version and note it

START NOW: Read CURSOR_TASKS.md and begin with TASK-001.
```

---

## SUBSEQUENT PROMPTS (agar Cursor ruk jaye):

**Agar Cursor ek task ke baad ruk jaye:**
```
Continue from where you left off. Read CURSOR_TASKS.md, find the next [ ] task, and complete it.
```

**Agar koi error aaye:**
```
There's an error: [paste error]. Fix it and continue with the current task.
```

**Agar specific task skip karni ho:**
```
Skip TASK-00X for now, mark it [SKIP], and continue with the next task.
```

**Status check:**
```
Show me the current status of all tasks in CURSOR_TASKS.md as a summary table.
```

**Kisi task ko dobara karna ho:**
```
Re-do TASK-00X completely. The previous implementation had issues: [describe issue].
```

---

## CURSOR SETTINGS FOR BEST RESULTS:

1. **Model:** Claude Sonnet 4.5 ya Claude Opus (best for complex code)
2. **Mode:** Agent mode (not Ask mode) — ye khud files create/edit karta hai
3. **Context:** Add entire project folder to context (@workspace)
4. **Auto-run:** Enable "Auto-run terminal commands" in settings

## FILE PLACEMENT:

```
your-project-folder/
├── .cursorrules          ← Cursor automatically reads this
├── CURSOR_TASKS.md       ← Task list
├── PROGRESS_LOG.md       ← Auto-updated by Cursor
└── ... (generated code)
```

## HOW CURSOR AGENT WORKS:

```
You paste master prompt
        ↓
Cursor reads .cursorrules (rules)
        ↓
Cursor reads CURSOR_TASKS.md
        ↓
Finds TASK-001 [ ]
        ↓
Creates all files for TASK-001
        ↓
Marks TASK-001 [x]
        ↓
Automatically starts TASK-002
        ↓
... continues until done
```

## ESTIMATED TIME:

| With Cursor Agent | Manual Coding |
|---|---|
| ~3-4 hours | ~15-20 hours |

Cursor will write the code, you review and run it!
