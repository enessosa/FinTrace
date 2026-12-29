package de.fintrace.settings;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** Bedeutung der Felder: siehe {@link Settings}. */
public record SettingsDto(
        @NotNull Boolean debitReminder,
        @NotNull @Min(0) @Max(14) Integer debitDaysBefore,
        @NotNull Boolean balanceReminder,
        @NotNull @Min(0) @Max(10) Integer balanceDaysBefore,
        @NotNull @Min(6) @Max(20) Integer reminderHour,
        @NotNull @Min(1) @Max(31) Integer planningDay,
        @NotNull @Min(1) @Max(60) Integer dueSoonDays,
        @NotNull @Min(1) @Max(36) Integer staleMonths) {

    static SettingsDto of(Settings s) {
        return new SettingsDto(s.debitReminder, s.debitDaysBefore, s.balanceReminder, s.balanceDaysBefore,
                s.reminderHour, s.planningDay, s.dueSoonDays, s.staleMonths);
    }

    void applyTo(Settings s) {
        s.debitReminder = debitReminder;
        s.debitDaysBefore = debitDaysBefore;
        s.balanceReminder = balanceReminder;
        s.balanceDaysBefore = balanceDaysBefore;
        s.reminderHour = reminderHour;
        s.planningDay = planningDay;
        s.dueSoonDays = dueSoonDays;
        s.staleMonths = staleMonths;
    }
}
