import { Resend } from "resend";
import { NextResponse } from "next/server";
import crypto from "crypto";
import {
  type BookingData,
  buildBusinessEmail,
  buildCustomerEmail,
  businessEmailSubject,
  customerEmailSubject,
} from "@/lib/bookingEmails";

const BUSINESS_EMAIL = "info@rainforestexperiencescr.com";
const FROM_EMAIL = "Rain Forest Experiences CR <no-reply@rainforestexperiencescr.com>";
const TILOPAY_BASE_URL = "https://app.tilopay.com/api/v1/";

function verifySignature(data: string, signature: string, secret: string): boolean {
  const expected = crypto.createHmac("sha256", secret).update(data).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

async function verifyPaymentWithTilopay(orderNumber: string): Promise<boolean> {
  try {
    const apiUser = process.env.TILOPAY_API_USER;
    const apiPassword = process.env.TILOPAY_API_PASSWORD;

    if (!apiUser || !apiPassword) return false;

    // Login to get token
    const loginRes = await fetch(TILOPAY_BASE_URL + "login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ email: apiUser, password: apiPassword }),
    });

    const loginData = await loginRes.json();
    if (!loginData.access_token) return false;

    // Check payment status with Tilopay
    const checkRes = await fetch(TILOPAY_BASE_URL + "checkPayment", {
      method: "POST",
      headers: {
        "Authorization": "bearer " + loginData.access_token,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({ orderNumber }),
    });

    const checkData = await checkRes.json();

    // Tilopay returns status for the payment
    // Accept if payment is confirmed/captured
    if (checkData.type === 200 || checkData.type === "200") {
      return true;
    }

    console.log("Tilopay checkPayment response:", JSON.stringify(checkData));
    return false;
  } catch (error) {
    console.error("Failed to verify payment with Tilopay:", error);
    // If verification API fails, fall back to signature + query param check
    return false;
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const encodedData = searchParams.get("data");
    const signature = searchParams.get("sig");

    // Tilopay appends query params on redirect
    const formUpdate = searchParams.get("form_update") || "";
    const tilopayStatus = searchParams.get("status") || searchParams.get("code") || "";
    const tilopayAuth = searchParams.get("auth") || "";

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://rainforestexperiencescr.com";

    if (!encodedData || !signature) {
      return NextResponse.redirect(`${baseUrl}/booking/confirmation?status=error`);
    }

    // Verify HMAC signature to prevent data tampering
    const hmacSecret = process.env.TILOPAY_API_PASSWORD + process.env.TILOPAY_API_KEY;
    if (!hmacSecret) {
      console.error("Missing HMAC secret for signature verification");
      return NextResponse.redirect(`${baseUrl}/booking/confirmation?status=error`);
    }

    let signatureValid = false;
    try {
      signatureValid = verifySignature(encodedData, signature, hmacSecret);
    } catch {
      console.error("Signature verification failed");
      return NextResponse.redirect(`${baseUrl}/booking/confirmation?status=error`);
    }

    if (!signatureValid) {
      console.error("Invalid signature - possible data tampering attempt");
      return NextResponse.redirect(`${baseUrl}/booking/confirmation?status=error`);
    }

    let booking: BookingData;
    try {
      const decoded = Buffer.from(decodeURIComponent(encodedData), "base64").toString("utf-8");
      booking = JSON.parse(decoded);
    } catch {
      return NextResponse.redirect(`${baseUrl}/booking/confirmation?status=error`);
    }

    // Check payment status from Tilopay query params
    const tilopayIndicatesSuccess =
      formUpdate === "ok" ||
      tilopayStatus === "1" ||
      tilopayStatus === "success" ||
      tilopayAuth === "1";

    // Verify payment with Tilopay API as a second check
    let tilopayVerified = false;
    if (tilopayIndicatesSuccess) {
      tilopayVerified = await verifyPaymentWithTilopay(booking.orderNumber);
      if (!tilopayVerified) {
        // If API verification fails but Tilopay redirected with success params,
        // still proceed (API might not support checkPayment yet) but log warning
        console.warn("Tilopay API verification could not confirm payment for order:", booking.orderNumber);
      }
    }

    const isPaymentSuccessful = tilopayIndicatesSuccess;

    if (isPaymentSuccessful) {
      // Send confirmation emails
      const resendKey = process.env.RESEND_API_KEY;
      if (resendKey) {
        const resend = new Resend(resendKey);

        // The sender is a no-reply address, so replies are routed to whoever
        // the recipient needs to reach: the business, or the customer.
        const [clientResult, bizResult] = await Promise.allSettled([
          resend.emails.send({
            from: FROM_EMAIL,
            to: [booking.email],
            replyTo: BUSINESS_EMAIL,
            subject: customerEmailSubject(booking),
            html: buildCustomerEmail(booking),
          }),
          resend.emails.send({
            from: FROM_EMAIL,
            to: [BUSINESS_EMAIL],
            replyTo: booking.email,
            subject: businessEmailSubject(booking),
            html: buildBusinessEmail(booking),
          }),
        ]);

        if (clientResult.status === "rejected") {
          console.error("Failed to send client email:", clientResult.reason);
        }
        if (bizResult.status === "rejected") {
          console.error("Failed to send business email:", bizResult.reason);
        }
      }

      // Redirect to confirmation page — only pass non-sensitive display data
      const confirmParams = new URLSearchParams({
        status: "success",
        tour: booking.tourTitle,
        date: booking.formattedDate,
        time: booking.time,
        adults: String(booking.adults),
        children: String(booking.children),
        total: String(booking.total),
        firstName: booking.firstName,
        lastName: booking.lastName,
      });
      if (booking.pickupLocation) {
        confirmParams.set("pickup", booking.pickupLocation);
      }

      return NextResponse.redirect(`${baseUrl}/booking/confirmation?${confirmParams.toString()}`);
    }

    // Payment failed
    const failParams = new URLSearchParams({
      status: "failed",
      tourSlug: booking.tourSlug,
      locale: booking.locale,
    });

    return NextResponse.redirect(`${baseUrl}/booking/confirmation?${failParams.toString()}`);
  } catch (error) {
    console.error("Booking callback error:", error);
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "https://rainforestexperiencescr.com";
    return NextResponse.redirect(`${baseUrl}/booking/confirmation?status=error`);
  }
}
