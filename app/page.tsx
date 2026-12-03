import { BookingProvider } from "@/components/BookingContext";
import { getTariffs } from "@/lib/pricing";
import BackgroundSymbols from "@/components/BackgroundSymbols";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import Tariffs from "@/components/Tariffs";
import Deposit from "@/components/Deposit";
import Games from "@/components/Games";
import Steps from "@/components/Steps";
import Delivery from "@/components/Delivery";
import BookingForm from "@/components/BookingForm";
import MobileBar from "@/components/MobileBar";
import Footer from "@/components/Footer";

/** Сторінка перебудовується щонайменше раз на 5 хв; після зміни цін у боті — одразу (revalidatePath). */
export const revalidate = 300;

export default async function HomePage() {
  const tariffs = await getTariffs();
  return (
    <BookingProvider tariffs={tariffs}>
      <BackgroundSymbols />
      <Header />
      <main>
        <Hero />
        <Tariffs />
        <Deposit />
        <Games />
        <Steps />
        <Delivery />
        <BookingForm />
      </main>
      <Footer />
      <MobileBar />
    </BookingProvider>
  );
}
