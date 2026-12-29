package de.fintrace.month;

/** Was bei der Bestandsaufnahme mit dem Gehalt für den Monat schon passiert ist. */
public enum SalaryState {
    /** Noch nicht auf dem Konto. */
    PENDING,
    /** Auf Main, aber noch nichts davon überwiesen. */
    RECEIVED,
    /** Auf die Konten verteilt, die Stände sind endgültig. */
    DISTRIBUTED
}
