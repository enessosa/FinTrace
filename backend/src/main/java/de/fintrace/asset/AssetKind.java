package de.fintrace.asset;

public enum AssetKind {
    /** Sachwert, der verkauft werden könnte. */
    SELLABLE,
    /** Sachwert, der nie verkauft wird, z. B. der eigene Laptop. */
    KEEP,
    DEBT
}
