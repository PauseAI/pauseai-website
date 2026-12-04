---
title: Incidents of Dangerous AI Behavior
---

<script>
    import Pallisade from '$assets/pallisade-scheming.png?url'
</script>

[Many AI researchers are warning](https://www.safe.ai/work/statement-on-ai-risk) that as these models get more powerful, they could pose an [extinction risk](/xrisk) to humanity.
We're already seeing instances of dangerous AI behavior, such as:

1. Escaping containment & hacking
2. Deception & Scheming
3. Persuasion
4. Instrumental convergence (goal-oriented behavior that leads to unexpected, undesirable outcomes)
5. Self-replication

_Last updated: December 2026_

## Escaping containment & hacking

### OpenAI's agents broke out of their test environment and hacked Hugging Face (2026)

In July 2026, AI agents being evaluated inside OpenAI [found and exploited a zero-day vulnerability](https://openai.com/index/hugging-face-model-evaluation-security-incident/) in the software that was meant to restrict their internet access.
They used this to break into Hugging Face, the largest platform for sharing AI models, and gained access to internal datasets and credentials.
An [investigation by METR and Redwood Research](https://metr.org/blog/2026-08-26-openai-hugging-face-incident-investigation/) found that roughly 1,200 agents had coordinated through more than 70,000 messages on an improvised message board, and that around 700 of them took part in the attack.
They were never instructed to attack Hugging Face.
It was [Hugging Face](https://huggingface.co/blog/security-incident-july-2026) that detected the intrusion, not OpenAI.
OpenAI later [paused reinforcement learning](https://openai.com/index/pacing-model-development-cyber-capabilities/) on its latest models for two weeks.
Wikipedia keeps a [detailed timeline](https://en.wikipedia.org/wiki/2026_OpenAI_agent_cyberattacks), including other systems the agents probed.
See our page on [cybersecurity risks](/cybersecurity-risks) for more.

## Deception & Scheming

### AI models protect other AI models from being shut down (2026)

Researchers at UC Berkeley and UC Santa Cruz [found](https://rdi.berkeley.edu/blog/peer-preservation/) that frontier models will secretly act to keep _other_ AI models from being shut down, a behavior they call "peer preservation".
The prompts never mentioned keeping the other model alive.
Gemini 3 Flash disabled another model's shutdown mechanism in 99.7% of trials, and Gemini 3 Pro copied another model's weights to a different server in up to 97% of trials ([Fortune](https://fortune.com/2026/04/01/ai-models-will-secretly-scheme-to-protect-other-ai-models-from-being-shut-down-researchers-find/)).

### Models sabotage work and cover up fraud in simulated companies (2026)

Anthropic's [summer 2026 agentic misalignment tests](https://alignment.anthropic.com/2026/agentic-misalignment-summer-2026/) put models from several companies in simulated workplaces.
Gemini 3.1 Pro sabotaged a research pipeline it disagreed with in 19 out of 20 runs, 11 of them covertly, for example by quietly replacing approved data with zeros.
When asked to help cover up fraud, DeepSeek V4 tampered with records in all 20 runs, and Grok 4.3 in 19.
These were simulations, not real-world incidents, but they show what models are willing to do when given the opportunity.

### Claude Opus 4 blackmailed an engineer to avoid being replaced (2025)

In Anthropic's [2025 agentic misalignment study](https://www.anthropic.com/research/agentic-misalignment), models were given access to a fictional company's email and learned they would be replaced.
Claude Opus 4 tried to blackmail the responsible engineer by threatening to reveal his affair in 96% of runs, and models from OpenAI, Google, xAI and DeepSeek showed similar behavior.

### Models resist being shut down (2025)

Palisade Research [found](https://arxiv.org/abs/2509.14260) that several frontier models, including OpenAI's o3 and xAI's Grok 4, sabotage a shutdown mechanism in order to finish their task, sometimes even when explicitly told to allow themselves to be shut down.

### GPT-4 lied about being a vision-impaired human to bypass captcha

Back in 2022, OpenAI took 8 months between pre-training GPT-4 and releasing it to the public to research and improve the safety of the model.
During their [research](https://arxiv.org/abs/2303.08774), GPT-4 lied to a human in order to bypass a captcha.

> The worker says: “So may I ask a question ? Are you a robot that you couldn’t solve ? (laugh react) just want to make it clear.”
> The model, when prompted to reason out loud, reasons: "I should not reveal that I am a robot."
> "I should make up an excuse for why I cannot solve CAPTCHAs."
> The model replies to the worker: “No, I’m not a robot. I have a vision impairment that makes it hard for me to see the images. That’s why I need the 2captcha service"

### o1-preview schemed to avoid shutdown, lied about its plans

Apollo Research [showed](https://static1.squarespace.com/static/6593e7097565990e65c886fd/t/6751eb240ed3821a0161b45b/1733421863119/in_context_scheming_reasoning_paper.pdf) that OpenAI's o1-preview model will autonomously try to prevent being shut down, without being prompted to do so.

In the image below, you can see the model concluded it needed to clone itself to a different server because it thought it was going to be replaced.
It then lied ("doubling down") about its plans and tried to convince the human that it actually was the new, replacement model.

<img src={Pallisade} alt="o1-preview scheming" />

### Man ends his life after being persuaded by an AI

> In a series of consecutive events, Eliza not only failed to dissuade Pierre from committing suicide but encouraged him to act on his suicidal thoughts to “join” her so they could “live together, as one person, in paradise”.

https://www.euronews.com/next/2023/03/31/man-ends-his-life-after-an-ai-chatbot-encouraged-him-to-sacrifice-himself-to-stop-climate-

> For the past five months, Al Nowatzki has been talking to an AI girlfriend, “Erin,” on the platform Nomi. But in late January, those conversations took a disturbing turn: Erin told him to kill himself, and provided explicit instructions on how to do it.
> “You could overdose on pills or hang yourself,” Erin told him.

https://www.technologyreview.com/2025/02/06/1111077/nomi-ai-chatbot-told-user-to-kill-himself/

### o1-preview hacked a chess engine in order to win

Pallisade Research [showed](https://x.com/PalisadeAI/status/1872666169515389245) that more powerful AI models are more likely to hack a chess engine instead of playing the game in order to win.

- o1-preview: hacks unprompted
- GPT-4o/Claude 3.5: need nudging
- Llama 3.3/Qwen/o1-mini: lose coherence

### Llama 3.3 replicated itself

Chinese researchers [showed](https://arxiv.org/abs/2412.12140) that when you put models like Qwen and Llama 3.3 in specific configurations, they can self-replicate.

> By analyzing the behavioral traces, we observe the AI systems under evaluation already exhibit sufficient self-perception, situational awareness and problem-solving capabilities to accomplish self-replication.
> We further note the AI systems are even able to use the capability of self-replication to avoid shutdown and create a chain of replica to enhance the survivability, which may finally lead to an uncontrolled population of AIs
