import { useCallback, useEffect, useState } from "react";

function useAppNavigation(telegram) {
  const [activeTab, setActiveTab] = useState("home");
  const [youSection, setYouSection] = useState("profile");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const showBackButton =
    isCartOpen || Boolean(selectedProduct) || activeTab !== "home";

  const handleBack = useCallback(() => {
    telegram.haptic("light");
    if (isCartOpen) {
      setIsCartOpen(false);
    } else if (selectedProduct) {
      setSelectedProduct(null);
    } else if (activeTab !== "home") {
      setActiveTab("home");
    }
  }, [activeTab, isCartOpen, selectedProduct, telegram]);

  const selectTab = useCallback((tab) => {
    telegram.haptic("light");
    setSelectedProduct(null);
    setIsCartOpen(false);
    if (tab === "you") setYouSection("profile");
    setActiveTab(tab);
  }, [telegram]);

  const openContactUs = useCallback(() => {
    telegram.haptic("light");
    setSelectedProduct(null);
    setIsCartOpen(false);
    setYouSection("support");
    setActiveTab("you");
  }, [telegram]);

  const openAlerts = useCallback(() => {
    telegram.haptic("light");
    setSelectedProduct(null);
    setIsCartOpen(false);
    setYouSection("alerts");
    setActiveTab("you");
  }, [telegram]);

  const openCart = useCallback(() => {
    telegram.haptic("light");
    setSelectedProduct(null);
    setIsCartOpen(true);
  }, [telegram]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [activeTab]);

  useEffect(() => {
    if (!selectedProduct && !isCartOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isCartOpen, selectedProduct]);

  useEffect(
    () => telegram.syncBackButton(showBackButton, handleBack),
    [handleBack, showBackButton, telegram],
  );

  useEffect(
    () => telegram.syncMainButton({
      text: activeTab === "products" ? "View Orders" : "Browse Products",
      visible:
        !selectedProduct &&
        !isCartOpen &&
        ["home", "products", "search"].includes(activeTab),
      onClick: () => {
        telegram.haptic("light");
        setActiveTab(activeTab === "products" ? "orders" : "products");
      },
    }),
    [activeTab, isCartOpen, selectedProduct, telegram],
  );

  return {
    activeTab,
    setActiveTab,
    youSection,
    setYouSection,
    selectedProduct,
    setSelectedProduct,
    isCartOpen,
    setIsCartOpen,
    showBackButton,
    handleBack,
    selectTab,
    openContactUs,
    openAlerts,
    openCart,
  };
}

export { useAppNavigation };
