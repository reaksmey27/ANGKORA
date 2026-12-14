import { CartSheet } from "../../cart";
import { ProductDetailSheet } from "../../catalog";
import { getCartItemQuantity } from "../../../utils/catalogLogic";

function AppOverlays({
  appState,
  navigation,
  telegram,
  language,
  marketplaceSettings,
  mapsEnabled,
  onAddToCart,
  showToast,
}) {
  const { state } = appState;
  const profile = state.profile;

  return (
    <>
      <ProductDetailSheet
        product={navigation.selectedProduct}
        cartQuantity={
          navigation.selectedProduct
            ? getCartItemQuantity(state.cart, navigation.selectedProduct.id)
            : 0
        }
        defaultPhone={profile.phone}
        defaultDistrict={profile.city}
        defaultLat={profile.addressLat}
        defaultLng={profile.addressLng}
        defaultPlaceId={profile.addressPlaceId}
        defaultAddressNote={profile.addressNote}
        language={language}
        currencySettings={marketplaceSettings}
        mapsEnabled={mapsEnabled}
        onClose={() => navigation.setSelectedProduct(null)}
        onAddToCart={onAddToCart}
        onSubmitInquiry={(input) => {
          telegram.haptic("success");
          return appState.submitProductInquiry(input).then((refCode) => {
            showToast(`Inquiry ${refCode} submitted`);
            return refCode;
          });
        }}
      />
      <CartSheet
        isOpen={navigation.isCartOpen}
        items={state.cart}
        defaultPhone={profile.phone}
        defaultDistrict={profile.city}
        defaultLat={profile.addressLat}
        defaultLng={profile.addressLng}
        defaultPlaceId={profile.addressPlaceId}
        defaultAddressNote={profile.addressNote}
        language={language}
        currencySettings={marketplaceSettings}
        mapsEnabled={mapsEnabled}
        onClose={() => navigation.setIsCartOpen(false)}
        onUpdateQuantity={(productId, delta) => {
          telegram.haptic("light");
          appState.updateCartQuantity(productId, delta);
        }}
        onClearCart={() => {
          telegram.haptic("light");
          appState.clearCart();
          showToast("Cart cleared");
        }}
        onBrowseCatalog={() => navigation.setActiveTab("products")}
        onSubmitCartInquiry={(input) => {
          telegram.haptic("success");
          return appState.submitCartInquiries(input).then((refs) => {
            showToast(
              `Submitted ${refs.length} cart inquir${refs.length === 1 ? "y" : "ies"}`,
            );
            return refs;
          });
        }}
      />
    </>
  );
}

export { AppOverlays };
