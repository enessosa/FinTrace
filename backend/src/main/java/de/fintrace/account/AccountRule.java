package de.fintrace.account;

/** Was am Monatsanfang auf einem Konto sein soll. */
public enum AccountRule {
    /** Abos und Ausgaben des Monats; am Monatsende ist alles ausgegeben. */
    SPENDING,
    /** Bedarf aller Rückstellungen. */
    RESERVES,
    /** Stand plus Spar-Kategorien. */
    CONTRIBUTION,
    /** Fester Zielbetrag, z. B. ein Notgroschen. */
    TARGET_AMOUNT,
    /** Alles, was die anderen Konten nicht brauchen. */
    REMAINDER
}
