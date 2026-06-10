class RuleEngineError(Exception):
    """Base exception for deterministic rule evaluation errors."""


class UnsupportedOperatorError(RuleEngineError):
    """Raised when a rule uses an operator outside the supported whitelist."""


class UnsupportedEffectError(RuleEngineError):
    """Raised when a rule uses an effect outside the supported whitelist."""
