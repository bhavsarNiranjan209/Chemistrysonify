# Support checkout

Both providers default to disabled. A preview does not send any information. The static site contains no payment credentials or backend. Leave the readiness flags unset until the respective server route is deployed with its keys and tested. Update the preview-only language on Support, Privacy and Terms and its translations before enabling payments.

The browser posts form data to a same-origin endpoint under the site base path. The server must independently validate the provider, currency, positive integer amount, provider limits and origin. Protect order creation against duplicate submissions. Return a hosted checkout flow and confirm final status on the server before acknowledging a contribution.

| Build flag set to true  | Endpoint             | provider | currency | amountMinor |
| ----------------------- | -------------------- | -------- | -------- | ----------- |
| RAZORPAY_CHECKOUT_READY | api/support/razorpay | razorpay | INR      | paise       |
| PAYPAL_CHECKOUT_READY   | api/support/paypal   | paypal   | USD      | cents       |

Store credentials only in the payment service. Follow [Razorpay’s order and signature verification steps](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps) and [PayPal’s server-side order and capture guide](https://developer.paypal.com/studio/checkout/standard/integrate). Check the deployed content security policy with the chosen hosted checkout flow. Test cancellation, failure, duplicate notifications and successful payment in each provider’s test environment.
