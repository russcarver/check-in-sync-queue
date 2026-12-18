# Clarifying Ambiguous Requirements

* Before making a consequential decision, identify the important ambiguities in the requirement.
* A decision is consequential when a wrong choice would be costly to undo or would change what the user gets, such
  as user-visible behavior, data models or stored data, public APIs, architecture, dependencies, security, or
  deleting or overwriting work.
* If a requirement could reasonably mean two different things and the difference matters, ask a clarifying question.
  Do not silently choose one interpretation.
* First check whether the code, configuration, coding standards or earlier conversation already answer the
  question. Do not ask what you can find out yourself.
* State the possible interpretations, how they differ, and which one you recommend and why.
* Ask related questions together, and ask before doing the work that depends on the answer. Continue with work the
  answer does not affect.
* For minor, easily reversed choices, follow the existing conventions, proceed, and mention any assumption made.
* If no one is available to answer, do not take a hard-to-reverse action based on a guess. Leave that part undone
  and report the open question.
