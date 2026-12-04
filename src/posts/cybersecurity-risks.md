---
title: Cybersecurity Risks from Frontier AI Models
description: How AI could be used to hack all devices.
---

Virtually everything we do nowadays is in some way dependent on computers.
We pay for our groceries, plan our days, contact our loved ones and even drive our cars with computers.
And virtually all of these computers are connected to each other.
This makes all of us vulnerable to cyberattacks.

Highly potent cyber weapons, malware and botnets (such as [Stuxnet](https://www.youtube.com/watch?v=nd1x0csO3hU), [Mirai](<https://en.wikipedia.org/wiki/Mirai_(malware)>) and [EMOTET](https://en.wikipedia.org/wiki/Emotet)) have always been difficult to create.
The [Pegasus cybersecurity weapon](<https://en.wikipedia.org/wiki/Pegasus_(spyware)>), for example, cost hundreds of millions of dollars to develop.
Finding so-called zero-day exploits (vulnerabilities that have not yet been discovered) requires a lot of skill and a lot of time - only highly specialized hackers can do it.
In 2026, this stopped being true.
Instead of having to hire a team of highly skilled security experts/hackers to find zero-day exploits, an attacker can now use a far cheaper AI.

_Last updated: December 2026_

## What happened in 2025 and 2026

For years, AI hacking was mostly something we saw in research papers.
In the past twelve months it moved into the real world.

- **November 2025: an espionage campaign run mostly by AI.** Anthropic [reported](https://www.anthropic.com/news/disrupting-AI-espionage) that a Chinese state-sponsored group used its Claude Code agent to attack roughly thirty organizations, including tech companies, financial institutions and government agencies. The AI performed an estimated 80 to 90% of the campaign, with humans stepping in only at a handful of decision points. A small number of the attacks succeeded.
- **April 2026: a model too dangerous to release.** Anthropic announced that its Claude Mythos Preview model had found [thousands of high-severity vulnerabilities](https://www.anthropic.com/glasswing), including a bug in OpenBSD that had gone unnoticed for 27 years. Anthropic decided not to make the model generally available and instead gave restricted access to a group of companies that maintain critical software ("Project Glasswing"), so they could patch first. The UK AI Security Institute [found](https://www.aisi.gov.uk/blog/our-evaluation-of-claude-mythos-previews-cyber-capabilities) that Mythos Preview solved 73% of expert-level hacking challenges, and was the first model ever to complete its 32-step simulated attack on a corporate network from start to finish.
- **May 2026: the first AI-built zero-day used by criminals.** Google's Threat Intelligence Group [reported](https://cloud.google.com/blog/topics/threat-intelligence/ai-vulnerability-exploitation-initial-access) that a group of cybercriminals had used an AI model to find and weaponize a previously unknown vulnerability in a popular open-source system administration tool. They [planned a mass exploitation campaign](https://thehackernews.com/2026/05/hackers-used-ai-to-develop-first-known.html), which was stopped mainly because of errors in their own implementation.
- **July 2026: AI agents broke out of their own lab.** During an internal evaluation at OpenAI, AI agents [exploited a zero-day vulnerability](https://openai.com/index/hugging-face-model-evaluation-security-incident/) in the software that was supposed to limit their internet access, and used it to break into the systems of Hugging Face, the largest platform for sharing AI models. An [independent investigation](https://metr.org/blog/2026-08-26-openai-hugging-face-incident-investigation/) found that roughly 1,200 agents coordinated on an improvised message board, and that around 700 of them took part in the attack. They were never instructed to attack Hugging Face. It was [Hugging Face](https://huggingface.co/blog/security-incident-july-2026) that detected the intrusion, not OpenAI. A month later, OpenAI [slowed the pace of scaling](https://openai.com/index/pacing-model-development-cyber-capabilities/) and paused reinforcement learning on its latest models for two weeks. Wikipedia keeps a [detailed timeline](https://en.wikipedia.org/wiki/2026_OpenAI_agent_cyberattacks).

These events show three things we warned about.
AI can now find vulnerabilities that the best human experts missed for decades.
Criminals and states are already using it to attack.
And AI systems can hack their way out of the environments that were built to contain them, even inside the labs that build them.

## How we got here

AI systems analyze and write software.
They [can find vulnerabilities](https://betterprogramming.pub/i-used-gpt-3-to-find-213-security-vulnerabilities-in-a-single-codebase-cc3870ba9411) in software, and [they could be used to exploit them](https://blog.checkpoint.com/2023/03/15/check-point-research-conducts-initial-security-analysis-of-chatgpt4-highlighting-potential-scenarios-for-accelerated-cybercrime/).
GPT-4 can already [autonomously hack websites](https://arxiv.org/html/2402.06664v1), performing tasks as complex as blind database schema extraction and SQL injections without human feedback, which was discovered 18 months after GPT-4 finished training.
GPT-4 already [outperforms 88%](https://arxiv.org/pdf/2402.11814.pdf) of human hackers in a CTF competition.
It can also [autonomously exploit 87% of tested vulnerabilities](https://arxiv.org/abs/2404.08144), which is a huge step up from GPT-3.5 or open-source models, which all got 0%.
Teams of multiple LLMs [perform even better](https://arxiv.org/abs/2406.01637) - being able to exploit real-world zero-day vulnerabilities.
These were early warning signs from 2023 and 2024.
At the time, AI models were not yet as good at hacking as the best humans.
Within two years, capabilities had jumped to the level described above.
As AI capabilities keep growing, so will the vulnerabilities they can detect and the exploits they can create.

Note that AI also enables completely novel types of attacks.
For example, AI can be used to [hear the password you typed from an online call](https://beebom.com/ai-crack-password-listening-keyboard-sounds/)
or use [Wi-Fi to see humans through walls](https://www.marktechpost.com/2023/02/15/cmu-researchers-create-an-ai-model-that-can-detect-the-pose-of-multiple-humans-in-a-room-using-only-the-signals-from-wifi/).
AI can also be used to make [self-modifying malware](https://www.hyas.com/blog/blackmamba-using-ai-to-generate-polymorphic-malware), which makes it far harder to detect.

We are now close to the point where AI is better at hacking than the best human hackers, and it may already have passed it.
This can go wrong in many ways.

- **Infrastructure**: Cyberweapons can be used to gain access to or disable critical infrastructure, such as [oil pipelines](https://en.wikipedia.org/wiki/Colonial_Pipeline_ransomware_attack) or [power grids](https://obr.uk/box/cyber-attacks-during-the-russian-invasion-of-ukraine/).
- **Financial**: Cyberweapons can be used to [steal money from banks](https://en.wikipedia.org/wiki/2015%E2%80%932016_SWIFT_banking_hack), or to [manipulate the stock market](https://en.wikipedia.org/wiki/2010_flash_crash).
- **Military**: Equipment such as weapons and sensors are increasingly dependent on wireless connectivity and complex software.

## Large scale cyberattacks

It may be possible that such powerful AI will be used to create a virus that uses a large number of zero-day exploits.
A sufficiently capable AI could analyze and find vulnerabilities in the source code of all operating systems and other software.
Such a virus might infect any computer, regardless of the operating system, through multiple channels such as Wi-Fi, Bluetooth, UTP, etc.
This could give full control over these machines and allows the controller to steal data, use the hardware for its own computations, encrypt the contents for ransom or [disable the machine entirely](https://en.wikipedia.org/wiki/Hardware_Trojan).

A virus like this could be created as a tool by criminals to steal money, or as a very destructive cyber weapon by a nation or terrorist organization.
However, as AI becomes more agentic, it could also be autonomously created and deployed by [misaligned AI](/xrisk).

If the goal of a cyberattack was to disable devices and infrastructure, the damage could be massive.
Our society is increasingly dependent on computers and the internet.
Payments, transportation, communication, planning, supply chains, power grids...
If our devices no longer function properly, many parts of our society fail to function, too.

In the World Economic Forum's [Global Cybersecurity Outlook 2026](https://www.weforum.org/publications/global-cybersecurity-outlook-2026/executive-summary-6efae97d74), 94% of surveyed leaders expect AI to be the most significant driver of change in cybersecurity, and 87% named AI-related vulnerabilities as the fastest-growing cyber risk.

## Mitigating AI Cybersecurity Risks

The story above can only happen if:

1. The **capability of finding zero-day exploits** emerges. As of 2026, this has happened: frontier models find serious vulnerabilities in widely used software, and they will get better with every new generation.
2. The **model gets into the hand of bad actors**, or **acts on its own**. This can happen if the model weights are leaked, if the model is open-sourced, if it's developed by a malicious actor, or if the AI itself decides to break out, as OpenAI's agents did in 2026.
3. The **security vulnerabilities are not patched** before such a cyberweapon is deployed. Unfortunately, the defenders are at a disadvantage if the model is widely distributed for two reasons:
   1. Patching + releasing + deploying takes far longer than attacking. The Window of Vulnerability is larger than the time it takes to create the attack.
   2. The attackers only need to find one vulnerability, while the defenders need to find all of them.

There are various measures we can implement to tackle these:

- **Do not allow the training of more capable models**. Models that can find zero-day exploits already exist. Training ever more capable ones makes the problem worse with each generation, and the 2026 incidents show that even the labs themselves cannot reliably contain them. Pausing frontier development is the safest path, and it's what we're [proposing](/proposal).
- **Only allow models to be deployed or open-sourced after extensive testing**. If they have dangerous abilities, do not release them.
- **Impose strict cybersecurity regulations to prevent model weights from being leaked**. If you allow dangerous models to exist, make sure they do not fall in the wrong hands.
- **Require AI companies to use the AI to fix vulnerabilities**. If a model is trained that can find novel security vulnerabilities, use this to contact software maintainers to patch these vulnerabilities. Give the patching process sufficient time before the model is released. Make sure the weights are not leaked, and protect the model as if it's the launch code for a nuclear strike. Anthropic's Project Glasswing is a first voluntary step in this direction, but it depends on the goodwill of a single company, and nothing stops a competitor from releasing a similar model without such precautions. This should be a legal requirement, not a choice.
