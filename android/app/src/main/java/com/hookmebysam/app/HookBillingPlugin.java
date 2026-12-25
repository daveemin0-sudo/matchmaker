package com.hookmebysam.app;

import com.android.billingclient.api.AccountIdentifiers;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Google Play billing for Hook Me's memberships (Plus, Gold, Platinum) in the Play Store app.
 *
 * The web app asks for the products and their local prices (getProducts), starts a purchase
 * (purchase) and, on start, lists the subscriptions this Google account already holds
 * (queryActive). It never decides who is a member: every purchase token goes to the backend,
 * which checks it with Google and only then grants the membership. Purchases are acknowledged
 * by the backend after it has granted them.
 */
@CapacitorPlugin(name = "HookBilling")
public class HookBillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private BillingClient client;
    private final Map<String, ProductDetails> details = new HashMap<>();
    private PluginCall pendingPurchase;

    @Override
    public void load() {
        client = BillingClient.newBuilder(getContext())
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .enableAutoServiceReconnection()
                .build();
    }

    private interface Ready { void run(); }

    private void whenConnected(PluginCall call, Ready then) {
        if (client.isReady()) { then.run(); return; }
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult result) {
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) then.run();
                else call.reject("Google Play billing isn't available: " + result.getDebugMessage(), String.valueOf(result.getResponseCode()));
            }
            @Override public void onBillingServiceDisconnected() { /* reconnects on its own */ }
        });
    }

    /** { ids: ["hookme_gold", ...] } -> { products: [{ productId, plans: [{ basePlanId, offerToken, price, priceMicros, currency, period }] }] } */
    @PluginMethod
    public void getProducts(PluginCall call) {
        JSONArray ids = call.getArray("ids");
        if (ids == null || ids.length() == 0) { call.reject("No product ids"); return; }
        whenConnected(call, () -> {
            List<QueryProductDetailsParams.Product> list = new ArrayList<>();
            for (int i = 0; i < ids.length(); i++) {
                String id = ids.optString(i, "");
                if (id.isEmpty()) continue;
                list.add(QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(BillingClient.ProductType.SUBS).build());
            }
            QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder().setProductList(list).build();
            client.queryProductDetailsAsync(params, (result, queried) -> {
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    call.reject("Couldn't load the plans: " + result.getDebugMessage(), String.valueOf(result.getResponseCode()));
                    return;
                }
                JSArray out = new JSArray();
                for (ProductDetails pd : queried.getProductDetailsList()) {
                    details.put(pd.getProductId(), pd);
                    JSObject p = new JSObject();
                    p.put("productId", pd.getProductId());
                    p.put("title", pd.getName());
                    JSArray plans = new JSArray();
                    List<ProductDetails.SubscriptionOfferDetails> offers = pd.getSubscriptionOfferDetails();
                    if (offers != null) for (ProductDetails.SubscriptionOfferDetails o : offers) {
                        // Base plans only (no promotional offers): one entry per duration.
                        if (o.getOfferId() != null) continue;
                        List<ProductDetails.PricingPhase> phases = o.getPricingPhases().getPricingPhaseList();
                        if (phases.isEmpty()) continue;
                        ProductDetails.PricingPhase ph = phases.get(phases.size() - 1);
                        JSObject plan = new JSObject();
                        plan.put("basePlanId", o.getBasePlanId());
                        plan.put("offerToken", o.getOfferToken());
                        plan.put("price", ph.getFormattedPrice());
                        plan.put("priceMicros", ph.getPriceAmountMicros());
                        plan.put("currency", ph.getPriceCurrencyCode());
                        plan.put("period", ph.getBillingPeriod());
                        plans.put(plan);
                    }
                    p.put("plans", plans);
                    out.put(p);
                }
                JSObject ret = new JSObject();
                ret.put("products", out);
                call.resolve(ret);
            });
        });
    }

    /** { productId, offerToken, accountId } -> { purchaseToken, productId, state } once Google Play finishes. */
    @PluginMethod
    public void purchase(PluginCall call) {
        String productId = call.getString("productId", "");
        String offerToken = call.getString("offerToken", "");
        String accountId = call.getString("accountId", "");
        String oldPurchaseToken = call.getString("oldPurchaseToken", "");
        ProductDetails pd = details.get(productId);
        if (pd == null || offerToken.isEmpty()) { call.reject("Load the plans first"); return; }
        if (pendingPurchase != null) { call.reject("A purchase is already open"); return; }
        whenConnected(call, () -> {
            List<BillingFlowParams.ProductDetailsParams> items = new ArrayList<>();
            items.add(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(pd).setOfferToken(offerToken).build());
            BillingFlowParams.Builder flow = BillingFlowParams.newBuilder().setProductDetailsParamsList(items);
            // Ties the purchase to this Hook Me account (a hash of the user id), checked by the backend.
            if (!accountId.isEmpty()) flow.setObfuscatedAccountId(accountId);
            // Changing plan: the new one takes the old one's place, and Google turns what is left of
            // the old plan into time on the new one. Without this both would keep charging.
            if (!oldPurchaseToken.isEmpty()) {
                flow.setSubscriptionUpdateParams(BillingFlowParams.SubscriptionUpdateParams.newBuilder()
                        .setOldPurchaseToken(oldPurchaseToken).build());
            }
            getBridge().saveCall(call);
            pendingPurchase = call;
            BillingResult r = client.launchBillingFlow(getActivity(), flow.build());
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                pendingPurchase = null;
                getBridge().releaseCall(call);
                call.reject("Couldn't open Google Play: " + r.getDebugMessage(), String.valueOf(r.getResponseCode()));
            }
        });
    }

    @Override
    public void onPurchasesUpdated(BillingResult result, List<Purchase> purchases) {
        PluginCall call = pendingPurchase;
        pendingPurchase = null;
        int code = result.getResponseCode();
        if (code == BillingClient.BillingResponseCode.OK && purchases != null && !purchases.isEmpty()) {
            Purchase p = purchases.get(0);
            JSObject ret = purchaseJson(p);
            if (call != null) { call.resolve(ret); getBridge().releaseCall(call); }
            else notifyListeners("purchaseUpdated", ret, true); // e.g. a pending payment that completed later
            return;
        }
        if (call == null) return;
        if (code == BillingClient.BillingResponseCode.USER_CANCELED) call.reject("cancelled", "CANCELLED");
        else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) call.reject("already owned", "ALREADY_OWNED");
        else call.reject("Purchase failed: " + result.getDebugMessage(), String.valueOf(code));
        getBridge().releaseCall(call);
    }

    /** Subscriptions this Google account holds now (to restore a membership on a new phone or after a renewal). */
    @PluginMethod
    public void queryActive(PluginCall call) {
        whenConnected(call, () -> client.queryPurchasesAsync(
                QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(),
                (result, list) -> {
                    if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                        call.reject("Couldn't read purchases: " + result.getDebugMessage(), String.valueOf(result.getResponseCode()));
                        return;
                    }
                    JSArray out = new JSArray();
                    for (Purchase p : list) out.put(purchaseJson(p));
                    JSObject ret = new JSObject();
                    ret.put("purchases", out);
                    ret.put("canReplace", true); // this version of the app can swap one plan for another
                    call.resolve(ret);
                }));
    }

    private JSObject purchaseJson(Purchase p) {
        JSObject o = new JSObject();
        o.put("purchaseToken", p.getPurchaseToken());
        o.put("productId", p.getProducts().isEmpty() ? "" : p.getProducts().get(0));
        o.put("state", p.getPurchaseState() == Purchase.PurchaseState.PURCHASED ? "purchased"
                : p.getPurchaseState() == Purchase.PurchaseState.PENDING ? "pending" : "unknown");
        o.put("acknowledged", p.isAcknowledged());
        AccountIdentifiers ids = p.getAccountIdentifiers();
        o.put("accountId", ids != null && ids.getObfuscatedAccountId() != null ? ids.getObfuscatedAccountId() : "");
        o.put("autoRenewing", p.isAutoRenewing());
        return o;
    }
}
