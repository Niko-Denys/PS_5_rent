"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { TARIFFS, type DeliveryId, type DepositId, type Tariff, type TariffId } from "@/lib/data";

interface BookingState {
  /** Актуальні тарифи (ціни з бази) */
  tariffs: Tariff[];
  tariff: TariffId;
  deposit: DepositId;
  delivery: DeliveryId;
  setTariff: (id: TariffId) => void;
  setDeposit: (id: DepositId) => void;
  setDelivery: (id: DeliveryId) => void;
  /** Лічильник, що збільшується при виборі в блоках вище — форма підсвічує змінене поле */
  pulse: { field: "tariff" | "deposit" | null; n: number };
}

const BookingContext = createContext<BookingState | null>(null);

export function BookingProvider({ children, tariffs = TARIFFS }: { children: React.ReactNode; tariffs?: Tariff[] }) {
  const [tariff, setTariffState] = useState<TariffId>("day3");
  const [deposit, setDepositState] = useState<DepositId>("contract");
  const [delivery, setDelivery] = useState<DeliveryId>("pickup");
  const [pulse, setPulse] = useState<BookingState["pulse"]>({ field: null, n: 0 });

  const setTariff = useCallback((id: TariffId) => {
    setTariffState(id);
    setPulse((p) => ({ field: "tariff", n: p.n + 1 }));
  }, []);

  const setDeposit = useCallback((id: DepositId) => {
    setDepositState(id);
    setPulse((p) => ({ field: "deposit", n: p.n + 1 }));
  }, []);

  const value = useMemo(
    () => ({ tariffs, tariff, deposit, delivery, setTariff, setDeposit, setDelivery, pulse }),
    [tariffs, tariff, deposit, delivery, setTariff, setDeposit, pulse],
  );

  return <BookingContext.Provider value={value}>{children}</BookingContext.Provider>;
}

export function useBooking() {
  const ctx = useContext(BookingContext);
  if (!ctx) throw new Error("useBooking must be used inside <BookingProvider>");
  return ctx;
}

export function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}
