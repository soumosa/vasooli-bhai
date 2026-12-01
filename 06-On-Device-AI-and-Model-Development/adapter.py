"""Safe abstaining scaffold. No model, external calls, or financial side effects."""
def interpret(message, actor, context):
    return {"intent": "clarify", "amount_text": None, "date_text": None, "needs_clarification": True}
