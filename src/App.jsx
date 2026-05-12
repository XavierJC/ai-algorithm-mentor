import { useMemo, useState } from "react";
import Editor from "@monaco-editor/react";
import { Send, Sparkles } from "lucide-react";

const problem = {
  id: "two-sum",
  title: "两数之和",
  difficulty: "简单",
  description:
    "给定一个整数数组 nums 和一个整数目标值 target，请你在该数组中找出和为目标值 target 的两个整数，并返回它们的数组下标。",
  examples: [
    {
      input: "nums = [2,7,11,15], target = 9",
      output: "[0,1]",
      explanation: "因为 nums[0] + nums[1] == 9，返回 [0, 1]。"
    },
    {
      input: "nums = [3,2,4], target = 6",
      output: "[1,2]",
      explanation: "因为 nums[1] + nums[2] == 6，返回 [1, 2]。"
    }
  ],
  constraints: [
    "2 <= nums.length <= 10^4",
    "-10^9 <= nums[i] <= 10^9",
    "-10^9 <= target <= 10^9",
    "只会存在一个有效答案"
  ]
};

const languageOptions = [
  {
    id: "cpp",
    label: "C++",
    monacoLanguage: "cpp",
    template: `#include <vector>
#include <unordered_map>
using namespace std;

class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        // 在这里编写你的解法
        return {};
    }
};
`
  },
  {
    id: "python",
    label: "Python",
    monacoLanguage: "python",
    template: `class Solution:
    def twoSum(self, nums: list[int], target: int) -> list[int]:
        # 在这里编写你的解法
        pass
`
  }
];

const initialMessages = [
  {
    id: 1,
    role: "mentor",
    content:
      "先说清楚：我不会直接给你完整答案。你可以把思路或代码贴过来，我会盯复杂度、边界条件和推理过程。"
  },
  {
    id: 2,
    role: "mentor",
    content:
      "从这题开始，先告诉我你准备暴力枚举，还是想用一种能快速查询补数的数据结构？"
  }
];

function App() {
  const [languageId, setLanguageId] = useState(languageOptions[0].id);
  const [codeByLanguage, setCodeByLanguage] = useState(() =>
    Object.fromEntries(languageOptions.map((language) => [language.id, language.template]))
  );
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);

  const activeLanguage = languageOptions.find((language) => language.id === languageId);
  const code = codeByLanguage[languageId] ?? "";

  const editorOptions = useMemo(
    () => ({
      minimap: { enabled: false },
      fontSize: 15,
      lineHeight: 24,
      padding: { top: 18, bottom: 18 },
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      wordWrap: "on",
      automaticLayout: true
    }),
    []
  );

  function onCodeChange(nextCode) {
    setCodeByLanguage((current) => ({
      ...current,
      [languageId]: nextCode ?? ""
    }));
    // 预留接口：可在这里接入保存、判题、防抖同步或外部状态管理。
  }

  function onLanguageChange(nextLanguageId) {
    setLanguageId(nextLanguageId);
    // 预留接口：可在这里同步用户选择的提交语言。
  }

  async function onSendMessage(message) {
    const userMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: message
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setIsSending(true);

    try {
      const reply = await requestMentorReply({
        message,
        code,
        language: activeLanguage.label,
        problem,
        history: nextMessages
      });

      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "mentor",
          content: reply
        }
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "mentor",
          content: `后端暂时没有给出有效回复：${error.message}`
        }
      ]);
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const message = draft.trim();

    if (!message || isSending) {
      return;
    }

    onSendMessage(message);
    setDraft("");
  }

  return (
    <main className="h-screen overflow-hidden bg-slate-100 text-slate-900">
      <div className="grid h-full grid-cols-1 lg:grid-cols-[4fr_6fr]">
        <section className="flex min-h-0 flex-col border-r border-slate-200 bg-white">
          <ProblemPanel />
          <ChatPanel
            messages={messages}
            draft={draft}
            isSending={isSending}
            onDraftChange={setDraft}
            onSubmit={handleSubmit}
          />
        </section>

        <section className="flex min-h-0 flex-col bg-[#121826]">
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-5 text-slate-200">
            <div>
              <p className="text-sm font-semibold">代码编辑器</p>
              <p className="text-xs text-slate-400">{activeLanguage.label} · Monaco Dark</p>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span>语言</span>
              <select
                className="h-8 rounded border border-white/10 bg-slate-900 px-2 text-sm font-medium text-slate-100 outline-none transition focus:border-indigo-400"
                value={languageId}
                onChange={(event) => onLanguageChange(event.target.value)}
              >
                {languageOptions.map((language) => (
                  <option key={language.id} value={language.id}>
                    {language.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="min-h-0 flex-1">
            <Editor
              height="100%"
              language={activeLanguage.monacoLanguage}
              theme="vs-dark"
              value={code}
              options={editorOptions}
              onChange={onCodeChange}
            />
          </div>
        </section>
      </div>
    </main>
  );
}

async function requestMentorReply({ message, code, language, problem, history }) {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message,
      code,
      language,
      problem,
      history: history.map(({ role, content }) => ({ role, content }))
    })
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const data = await response.json();
  return data.reply;
}

function ProblemPanel() {
  return (
    <article className="min-h-0 flex-[0.46] overflow-y-auto border-b border-slate-200 px-6 py-5">
      <div className="mb-4 flex items-center gap-3">
        <h1 className="text-2xl font-bold tracking-normal text-slate-950">{problem.title}</h1>
        <span className="rounded bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
          {problem.difficulty}
        </span>
      </div>

      <p className="text-sm leading-7 text-slate-700">{problem.description}</p>

      <div className="mt-6 space-y-4">
        {problem.examples.map((example, index) => (
          <section key={example.input}>
            <h2 className="mb-2 text-sm font-semibold text-slate-950">示例 {index + 1}</h2>
            <div className="rounded border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-6 text-slate-700">
              <p>输入：{example.input}</p>
              <p>输出：{example.output}</p>
              <p>解释：{example.explanation}</p>
            </div>
          </section>
        ))}
      </div>

      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold text-slate-950">约束条件</h2>
        <ul className="space-y-1 text-sm leading-6 text-slate-700">
          {problem.constraints.map((item) => (
            <li key={item}>• {item}</li>
          ))}
        </ul>
      </section>
    </article>
  );
}

function ChatPanel({ messages, draft, isSending, onDraftChange, onSubmit }) {
  return (
    <section className="flex min-h-0 flex-[0.54] flex-col bg-slate-50">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-slate-200 px-5">
        <Sparkles className="h-4 w-4 text-indigo-600" />
        <h2 className="text-sm font-semibold text-slate-950">AI 导师</h2>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {messages.map((message) => (
          <ChatBubble key={message.id} message={message} />
        ))}
        {isSending && (
          <ChatBubble
            message={{
              role: "mentor",
              content: "我在看你的代码和题目上下文，别急。"
            }}
          />
        )}
      </div>

      <form onSubmit={onSubmit} className="shrink-0 border-t border-slate-200 bg-white p-4">
        <div className="flex items-end gap-3">
          <textarea
            className="max-h-28 min-h-11 flex-1 resize-none rounded border border-slate-300 bg-white px-3 py-2.5 text-sm leading-6 text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            placeholder="向导师提问..."
            value={draft}
            disabled={isSending}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button
            type="submit"
            disabled={isSending}
            className="grid h-11 w-11 shrink-0 place-items-center rounded bg-indigo-600 text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-200 disabled:cursor-not-allowed disabled:bg-slate-400"
            aria-label="发送消息"
            title="发送消息"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </section>
  );
}

function ChatBubble({ message }) {
  const isUser = message.role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[82%] rounded px-3.5 py-2.5 text-sm leading-6 shadow-sm ${
          isUser
            ? "bg-indigo-600 text-white"
            : "border border-slate-200 bg-white text-slate-800"
        }`}
      >
        <div
          className={`mb-1 text-xs font-semibold ${
            isUser ? "text-indigo-100" : "text-slate-500"
          }`}
        >
          {isUser ? "用户" : "导师"}
        </div>
        <p className="whitespace-pre-wrap">{message.content}</p>
      </div>
    </div>
  );
}

export default App;
