package de.fintrace.settings;

import de.fintrace.common.ApiException;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.ZoneId;
import java.util.Currency;
import java.util.List;
import java.util.Locale;

/** Bedeutung der Felder: siehe {@link Settings}. */
public record SettingsDto(
        @NotNull Boolean debitReminder,
        @NotNull @Min(0) @Max(14) Integer debitDaysBefore,
        @NotNull Boolean balanceReminder,
        @NotNull @Min(0) @Max(10) Integer balanceDaysBefore,
        @NotNull @Min(6) @Max(20) Integer reminderHour,
        @NotNull @Min(1) @Max(31) Integer planningDay,
        @NotNull @Min(1) @Max(60) Integer dueSoonDays,
        @NotNull @Min(1) @Max(36) Integer staleMonths,
        @NotNull String timeZone,
        @NotNull String locale,
        @NotNull String currency) {

    static SettingsDto of(Settings s) {
        return new SettingsDto(s.debitReminder, s.debitDaysBefore, s.balanceReminder, s.balanceDaysBefore,
                s.reminderHour, s.planningDay, s.dueSoonDays, s.staleMonths, s.timeZone, s.locale, s.currency);
    }

    void applyTo(Settings s) {
        if (!ZoneId.getAvailableZoneIds().contains(timeZone)) {
            throw ApiException.badRequest("Unbekannte Zeitzone: " + timeZone);
        }
        if (!List.of(Locale.getAvailableLocales()).contains(Locale.forLanguageTag(locale)) || locale.isBlank()) {
            throw ApiException.badRequest("Unbekanntes Format: " + locale);
        }
        if (Currency.getAvailableCurrencies().stream().noneMatch(c -> c.getCurrencyCode().equals(currency))) {
            throw ApiException.badRequest("Unbekannte Währung: " + currency);
        }
        s.timeZone = timeZone;
        s.locale = locale;
        s.currency = currency;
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
