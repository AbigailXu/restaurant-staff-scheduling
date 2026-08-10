from django.contrib import admin

from .models import Shift, StaffMember


@admin.register(StaffMember)
class StaffMemberAdmin(admin.ModelAdmin):
    list_display = ["name", "role", "phone"]
    list_filter = ["role"]
    search_fields = ["name"]


@admin.register(Shift)
class ShiftAdmin(admin.ModelAdmin):
    list_display = ["date", "start_time", "end_time", "required_role", "assigned_staff"]
    list_filter = ["required_role", "date"]
