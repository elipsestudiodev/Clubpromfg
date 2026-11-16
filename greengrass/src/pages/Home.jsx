import HeroSection from "../components/HeroSection";
import ProductSection from "../components/ProductSection";
import SEO from "../components/SEO";

export default function Home() {
  return (
    <div>
      <SEO slug="home" />
      {/* Home page ka main content yahan aayega */}
      <HeroSection />

       {/* Product Brands Section*/}
      <ProductSection />

    </div>
  );
}
