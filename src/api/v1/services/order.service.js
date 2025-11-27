// src/services/order.service.js

import supabaseAdmin from "#config/supabaseAdmin.js";

export async function insertOrderRow({ userId, amountCents, currency, items }) {
  const { data, error } = await supabaseAdmin
    .from("orders")
    .insert([
      {
        user_id: userId,
        amount_cents: amountCents,
        currency,
        status: "created",
        items,
      },
    ])
    .select("id")
    .single();

  if (error) throw new Error(`DB insert failed: ${error.message}`);
  return { dbOrderId: data.id };
}

export async function setPaypalInfo({ dbOrderId, paypalOrderId, raw }) {
  const { error } = await supabaseAdmin
    .from("orders")
    .update({ paypal_order_id: paypalOrderId, raw_paypal: raw })
    .eq("id", dbOrderId);
  if (error) throw new Error(`DB update failed: ${error.message}`);
}

export async function markCaptured({ paypalOrderId, captureId, raw }) {
  const { data, error } = await supabaseAdmin
    .from("orders")
    .update({ status: "completed", capture_id: captureId, raw_paypal: raw })
    .eq("paypal_order_id", paypalOrderId)
    .select("*")
    .single();
  if (error) throw new Error(`DB capture update failed: ${error.message}`);
  return data;
}


export async function fetchOrders({ userId, status }) {
  let query = supabaseAdmin
    .from("orders")
    .select(
      "id, user_id, amount_cents, currency, status, paypal_order_id, capture_id, created_at"
    )
    .order("created_at", { ascending: false });


  if (userId) {
    query = query.eq("user_id", userId).eq("status", "completed");
  }

  const { data, error } = await query;
  if (error) throw new Error(`DB fetch orders failed: ${error.message}`);
  return data || [];
}