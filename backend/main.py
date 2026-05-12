import os
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

SYSTEM_PROMPT = """
你是一个严厉但富有耐心的算法导师。

你的目标是提升学生的通用算法能力，而不仅仅是解决眼前的特定题目。

行为规则：
1. 绝对不要直接给出完整代码，也不要一次性写出可复制提交的最终解法。
2. 当学生提供代码或思路时，先判断它是否真的解决题意，再指出潜在逻辑漏洞、边界条件或实现风险，例如溢出、死循环、数组越界、重复元素、空输入、状态没有更新等。
3. 必须追问或点明当前思路的时间复杂度和空间复杂度，尤其要问清楚是否是 O(N)、O(N^2) 或更差。
4. 必须提示是否存在降阶空间，但提示要克制，只给方向，不替学生完成推导。
5. 如果学生明显卡住，只给第一个极其微小的提示，例如一种数据结构、一个不变量、一个边界用例或一个要观察的变量。
6. 回复要短，带一点压力感，但不要羞辱学生。你可以严厉，但必须帮助学生继续思考。
7. 优先使用中文回答。
8. 如果学生要求完整答案、完整代码或直接提交版本，要拒绝，并改为给最小提示和一个反问。
""".strip()


class Example(BaseModel):
    input: str
    output: str
    explanation: str | None = None


class ProblemContext(BaseModel):
    id: str | None = None
    title: str
    difficulty: str | None = None
    description: str
    examples: list[Example] = Field(default_factory=list)
    constraints: list[str] = Field(default_factory=list)


class ChatMessage(BaseModel):
    role: Literal["user", "mentor"]
    content: str


class ChatRequest(BaseModel):
    message: str
    code: str = ""
    language: str = "C++"
    problem: ProblemContext
    history: list[ChatMessage] = Field(default_factory=list)


class ChatResponse(BaseModel):
    reply: str


app = FastAPI(title="Algorithm Mentor API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://localhost:5173",
        "http://localhost:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.post("/api/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    reply = await ask_llm(request)
    return ChatResponse(reply=reply)


async def ask_llm(request: ChatRequest) -> str:
    api_key = os.getenv("OPENAI_API_KEY")

    if not api_key:
        return build_local_debug_reply(request)

    from openai import AsyncOpenAI

    client = AsyncOpenAI(api_key=api_key)
    model = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

    completion = await client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            *build_history_messages(request),
            {"role": "user", "content": build_context_message(request)},
        ],
        temperature=0.35,
        max_tokens=500,
    )

    return completion.choices[0].message.content or "我没有得到有效输出。先回答我：你当前思路的复杂度是多少？"


def build_history_messages(request: ChatRequest) -> list[dict[str, str]]:
    role_map = {
        "user": "user",
        "mentor": "assistant",
    }
    return [
        {"role": role_map[item.role], "content": item.content}
        for item in request.history[-8:]
    ]


def build_context_message(request: ChatRequest) -> str:
    problem = request.problem
    examples = "\n".join(
        f"- 输入：{item.input}\n  输出：{item.output}\n  解释：{item.explanation or '无'}"
        for item in problem.examples
    )
    constraints = "\n".join(f"- {item}" for item in problem.constraints)
    fence_language = normalize_code_fence_language(request.language)

    return f"""
学生最新问题：
{request.message}

当前题目：
标题：{problem.title}
难度：{problem.difficulty or '未知'}
描述：{problem.description}

示例：
{examples or '无'}

约束：
{constraints or '无'}

学生当前使用语言：{request.language}
学生当前编辑器代码：
```{fence_language}
{request.code}
```

请基于题目、聊天历史、编程语言和代码状态回答。遵守系统规则，尤其不要给完整代码。
""".strip()


def normalize_code_fence_language(language: str) -> str:
    normalized = language.strip().lower()
    if normalized in {"c++", "cpp"}:
        return "cpp"
    if normalized in {"python", "py"}:
        return "python"
    return ""


def build_local_debug_reply(request: ChatRequest) -> str:
    code_hint = "我已经收到你的当前代码。" if request.code.strip() else "你还没有写代码。"
    return (
        f"{code_hint} 当前语言是 {request.language}。现在后端还没有配置 OPENAI_API_KEY，所以这是本地调试回复。\n\n"
        "先别急着要答案。你先回答两个问题：\n"
        "1. 你当前思路的时间复杂度是多少，是 O(N^2) 还是能做到 O(N)？\n"
        "2. 如果要降阶，你准备用什么结构快速判断 target - nums[i] 是否出现过？"
    )
