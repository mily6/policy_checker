from django.contrib import admin

from apps.evaluations.models import PolicyEvaluation, PolicyEvaluationRuleMatch


class PolicyEvaluationRuleMatchInline(admin.TabularInline):
    model = PolicyEvaluationRuleMatch
    extra = 0
    fields = ("rule_name", "matched", "priority", "reason")


@admin.register(PolicyEvaluation)
class PolicyEvaluationAdmin(admin.ModelAdmin):
    list_display = ("request", "decision", "evaluated_by", "evaluated_at")
    list_filter = ("decision", "evaluated_at")
    search_fields = ("request__title", "request__vendor_name")
    readonly_fields = ("created_at", "updated_at", "evaluated_at")
    inlines = [PolicyEvaluationRuleMatchInline]


@admin.register(PolicyEvaluationRuleMatch)
class PolicyEvaluationRuleMatchAdmin(admin.ModelAdmin):
    list_display = ("rule_name", "evaluation", "matched", "priority")
    list_filter = ("matched",)
    search_fields = ("rule_name", "reason")
