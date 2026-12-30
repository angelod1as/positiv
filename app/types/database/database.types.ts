
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "app_settings": {
                  Row: {
                    "card_payments_enabled": boolean,"id": boolean,"likert_enabled": boolean,"likert_required": boolean,"online_payments_enabled": boolean,"registration_limit": number,"survey_enabled": boolean,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "card_payments_enabled"?: boolean,"id"?: boolean,"likert_enabled"?: boolean,"likert_required"?: boolean,"online_payments_enabled"?: boolean,"registration_limit"?: number,"survey_enabled"?: boolean,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "card_payments_enabled"?: boolean,"id"?: boolean,"likert_enabled"?: boolean,"likert_required"?: boolean,"online_payments_enabled"?: boolean,"registration_limit"?: number,"survey_enabled"?: boolean,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "app_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"auth_attempts": {
                  Row: {
                    "created_at": string,"id": number,"key_hash": string,"scope": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"key_hash": string,"scope": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"key_hash"?: string,"scope"?: string
                  }
                  Relationships: [
                    
                  ]
                },"blocked_signup_domains": {
                  Row: {
                    "created_at": string,"domain": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"domain": string
                  }
                  Update: {
                    "created_at"?: string,"domain"?: string
                  }
                  Relationships: [
                    
                  ]
                },"email_consents": {
                  Row: {
                    "access_token": string,"confirmed_at": string | null,"created_at": string,"marketing": boolean,"marketing_at": string | null,"newsletter": boolean,"newsletter_at": string | null,"profile_id": string,"registration_alerts": boolean,"registration_alerts_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "access_token"?: string,"confirmed_at"?: string | null,"created_at"?: string,"marketing"?: boolean,"marketing_at"?: string | null,"newsletter"?: boolean,"newsletter_at"?: string | null,"profile_id": string,"registration_alerts"?: boolean,"registration_alerts_at"?: string | null
                  }
                  Update: {
                    "access_token"?: string,"confirmed_at"?: string | null,"created_at"?: string,"marketing"?: boolean,"marketing_at"?: string | null,"newsletter"?: boolean,"newsletter_at"?: string | null,"profile_id"?: string,"registration_alerts"?: boolean,"registration_alerts_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "email_consents_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"event_demographics_history": {
                  Row: {
                    "age_average": number | null,"age_max": number | null,"age_min": number | null,"calculated_at": string,"created_at": string,"event_id": string,"gender_cis": number,"gender_other_percentage": number,"gender_other_values": (string)[] | null,"gender_trans": number,"id": string,"orientation_ace_demi": number,"orientation_bi_pan": number,"orientation_homo": number,"orientation_other_percentage": number,"orientation_other_values": (string)[] | null,"orientation_straight": number,"race_color_black": number,"race_color_brown": number,"race_color_indigenous": number,"race_color_other_percentage": number,"race_color_other_values": (string)[] | null,"race_color_white": number,"race_color_yellow": number,"total": number,"veteran_no": number,"veteran_yes": number
                  }
                  ComputedFields: never
                  Insert: {
                    "age_average"?: number | null,"age_max"?: number | null,"age_min"?: number | null,"calculated_at"?: string,"created_at"?: string,"event_id": string,"gender_cis"?: number,"gender_other_percentage"?: number,"gender_other_values"?: (string)[] | null,"gender_trans"?: number,"id"?: string,"orientation_ace_demi"?: number,"orientation_bi_pan"?: number,"orientation_homo"?: number,"orientation_other_percentage"?: number,"orientation_other_values"?: (string)[] | null,"orientation_straight"?: number,"race_color_black"?: number,"race_color_brown"?: number,"race_color_indigenous"?: number,"race_color_other_percentage"?: number,"race_color_other_values"?: (string)[] | null,"race_color_white"?: number,"race_color_yellow"?: number,"total"?: number,"veteran_no"?: number,"veteran_yes"?: number
                  }
                  Update: {
                    "age_average"?: number | null,"age_max"?: number | null,"age_min"?: number | null,"calculated_at"?: string,"created_at"?: string,"event_id"?: string,"gender_cis"?: number,"gender_other_percentage"?: number,"gender_other_values"?: (string)[] | null,"gender_trans"?: number,"id"?: string,"orientation_ace_demi"?: number,"orientation_bi_pan"?: number,"orientation_homo"?: number,"orientation_other_percentage"?: number,"orientation_other_values"?: (string)[] | null,"orientation_straight"?: number,"race_color_black"?: number,"race_color_brown"?: number,"race_color_indigenous"?: number,"race_color_other_percentage"?: number,"race_color_other_values"?: (string)[] | null,"race_color_white"?: number,"race_color_yellow"?: number,"total"?: number,"veteran_no"?: number,"veteran_yes"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_demographics_history_event_id_fkey"
      columns: ["event_id"]
isOneToOne: true
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"event_invites": {
                  Row: {
                    "created_at": string,"event_id": string,"id": string,"profile_id": string,"revoked_at": string | null,"token": string,"used_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_id": string,"id"?: string,"profile_id": string,"revoked_at"?: string | null,"token": string,"used_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string,"id"?: string,"profile_id"?: string,"revoked_at"?: string | null,"token"?: string,"used_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_invites_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_invites_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"event_newsletter_campaigns": {
                  Row: {
                    "campaign_creation_time": string | null,"campaign_id": string | null,"campaign_is_created": boolean,"campaign_is_sent": boolean,"campaign_sent_time": string | null,"campaign_type": Database["public"]['Enums']["campaign_type"],"created_at": string,"event_id": string,"id": string,"last_attempt": string | null,"last_error": Json | null,"should_send_at": string | null,"times_attempted": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_creation_time"?: string | null,"campaign_id"?: string | null,"campaign_is_created"?: boolean,"campaign_is_sent"?: boolean,"campaign_sent_time"?: string | null,"campaign_type"?: Database["public"]['Enums']["campaign_type"],"created_at"?: string,"event_id": string,"id"?: string,"last_attempt"?: string | null,"last_error"?: Json | null,"should_send_at"?: string | null,"times_attempted"?: number,"updated_at"?: string
                  }
                  Update: {
                    "campaign_creation_time"?: string | null,"campaign_id"?: string | null,"campaign_is_created"?: boolean,"campaign_is_sent"?: boolean,"campaign_sent_time"?: string | null,"campaign_type"?: Database["public"]['Enums']["campaign_type"],"created_at"?: string,"event_id"?: string,"id"?: string,"last_attempt"?: string | null,"last_error"?: Json | null,"should_send_at"?: string | null,"times_attempted"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_newsletter_campaigns_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"event_participants": {
                  Row: {
                    "admin_general_notes": string | null,"application_date": string,"application_status": Database["public"]['Enums']["application_status_enum"],"attendance_status": Database["public"]['Enums']["attendance_status_enum"],"bond": string | null,"cancellation_date": string | null,"cancellation_reason": string | null,"companions": string | null,"created_at": string,"did_not_respond": boolean,"event_id": string,"id": string,"is_user_applied": boolean,"notes": string | null,"profile_id": string | null,"referrals": string | null,"referred": string,"rules_visited_at": string | null,"spot_type": Database["public"]['Enums']["spot_type"],"updated_at": string,"was_selected_for_rotation": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_general_notes"?: string | null,"application_date"?: string,"application_status"?: Database["public"]['Enums']["application_status_enum"],"attendance_status"?: Database["public"]['Enums']["attendance_status_enum"],"bond"?: string | null,"cancellation_date"?: string | null,"cancellation_reason"?: string | null,"companions"?: string | null,"created_at"?: string,"did_not_respond"?: boolean,"event_id": string,"id"?: string,"is_user_applied"?: boolean,"notes"?: string | null,"profile_id"?: string | null,"referrals"?: string | null,"referred"?: string,"rules_visited_at"?: string | null,"spot_type"?: Database["public"]['Enums']["spot_type"],"updated_at"?: string,"was_selected_for_rotation"?: boolean
                  }
                  Update: {
                    "admin_general_notes"?: string | null,"application_date"?: string,"application_status"?: Database["public"]['Enums']["application_status_enum"],"attendance_status"?: Database["public"]['Enums']["attendance_status_enum"],"bond"?: string | null,"cancellation_date"?: string | null,"cancellation_reason"?: string | null,"companions"?: string | null,"created_at"?: string,"did_not_respond"?: boolean,"event_id"?: string,"id"?: string,"is_user_applied"?: boolean,"notes"?: string | null,"profile_id"?: string | null,"referrals"?: string | null,"referred"?: string,"rules_visited_at"?: string | null,"spot_type"?: Database["public"]['Enums']["spot_type"],"updated_at"?: string,"was_selected_for_rotation"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_participants_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_participants_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "auto_publish": boolean,"created_at": string,"emoji": string | null,"event_status": Database["public"]['Enums']["event_status"],"event_type": Database["public"]['Enums']["event_type_enum"],"id": string,"listmonk_list_id": number | null,"listmonk_list_synced_at": string | null,"location": string | null,"ticket_price": number | null,"time_application_start": string | null,"time_event_end": string | null,"time_event_start": string | null,"time_group_end": string | null,"time_group_start": string | null,"time_payment_end": string | null,"time_payment_start": string | null,"title": string | null,"total_spots": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_publish"?: boolean,"created_at"?: string,"emoji"?: string | null,"event_status"?: Database["public"]['Enums']["event_status"],"event_type"?: Database["public"]['Enums']["event_type_enum"],"id"?: string,"listmonk_list_id"?: number | null,"listmonk_list_synced_at"?: string | null,"location"?: string | null,"ticket_price"?: number | null,"time_application_start"?: string | null,"time_event_end"?: string | null,"time_event_start"?: string | null,"time_group_end"?: string | null,"time_group_start"?: string | null,"time_payment_end"?: string | null,"time_payment_start"?: string | null,"title"?: string | null,"total_spots"?: number | null
                  }
                  Update: {
                    "auto_publish"?: boolean,"created_at"?: string,"emoji"?: string | null,"event_status"?: Database["public"]['Enums']["event_status"],"event_type"?: Database["public"]['Enums']["event_type_enum"],"id"?: string,"listmonk_list_id"?: number | null,"listmonk_list_synced_at"?: string | null,"location"?: string | null,"ticket_price"?: number | null,"time_application_start"?: string | null,"time_event_end"?: string | null,"time_event_start"?: string | null,"time_group_end"?: string | null,"time_group_start"?: string | null,"time_payment_end"?: string | null,"time_payment_start"?: string | null,"title"?: string | null,"total_spots"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"feedbacks": {
                  Row: {
                    "can_contact": boolean,"created_at": string,"email": string | null,"feedback_text": string,"has_participated": Database["public"]['Enums']["feedback_participation_enum"],"id": string,"ip_address": string,"name": string | null,"status": Database["public"]['Enums']["feedback_status_enum"],"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "can_contact"?: boolean,"created_at"?: string,"email"?: string | null,"feedback_text": string,"has_participated"?: Database["public"]['Enums']["feedback_participation_enum"],"id"?: string,"ip_address": string,"name"?: string | null,"status"?: Database["public"]['Enums']["feedback_status_enum"],"whatsapp"?: string | null
                  }
                  Update: {
                    "can_contact"?: boolean,"created_at"?: string,"email"?: string | null,"feedback_text"?: string,"has_participated"?: Database["public"]['Enums']["feedback_participation_enum"],"id"?: string,"ip_address"?: string,"name"?: string | null,"status"?: Database["public"]['Enums']["feedback_status_enum"],"whatsapp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"likert_answers": {
                  Row: {
                    "answer": number,"comment": string | null,"id": string,"position": number,"statement_key": string,"statement_text": string,"submission_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answer": number,"comment"?: string | null,"id"?: string,"position": number,"statement_key": string,"statement_text": string,"submission_id": string
                  }
                  Update: {
                    "answer"?: number,"comment"?: string | null,"id"?: string,"position"?: number,"statement_key"?: string,"statement_text"?: string,"submission_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "likert_answers_submission_id_fkey"
      columns: ["submission_id"]
isOneToOne: false
      referencedRelation: "likert_submissions"
      referencedColumns: ["id"]
    }
                  ]
                },"likert_submissions": {
                  Row: {
                    "been_to": (string)[],"id": string,"non_monogamy_since": string | null,"profile_id": string,"submitted_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "been_to": (string)[],"id"?: string,"non_monogamy_since"?: string | null,"profile_id": string,"submitted_at"?: string
                  }
                  Update: {
                    "been_to"?: (string)[],"id"?: string,"non_monogamy_since"?: string | null,"profile_id"?: string,"submitted_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "likert_submissions_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"newsletter_subscriptions": {
                  Row: {
                    "consent_given": boolean,"created_at": string,"first_consent_given_at": string | null,"id": string,"last_consent_given_at": string | null,"last_sync_attempt_at": string | null,"listmonk_subscriber_id": number | null,"profile_id": string,"retry_count": number,"subscribed_at": string | null,"subscription_source": string | null,"sync_status": string | null,"unsubscribed_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_given"?: boolean,"created_at"?: string,"first_consent_given_at"?: string | null,"id"?: string,"last_consent_given_at"?: string | null,"last_sync_attempt_at"?: string | null,"listmonk_subscriber_id"?: number | null,"profile_id": string,"retry_count"?: number,"subscribed_at"?: string | null,"subscription_source"?: string | null,"sync_status"?: string | null,"unsubscribed_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "consent_given"?: boolean,"created_at"?: string,"first_consent_given_at"?: string | null,"id"?: string,"last_consent_given_at"?: string | null,"last_sync_attempt_at"?: string | null,"listmonk_subscriber_id"?: number | null,"profile_id"?: string,"retry_count"?: number,"subscribed_at"?: string | null,"subscription_source"?: string | null,"sync_status"?: string | null,"unsubscribed_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "newsletter_subscriptions_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_emails": {
                  Row: {
                    "attempts": number,"claimed_at": string | null,"created_at": string,"given_up_at": string | null,"id": string,"kind": Database["public"]['Enums']["payment_email_kind"],"last_error": string | null,"next_attempt_at": string | null,"payment_id": string,"sent_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"claimed_at"?: string | null,"created_at"?: string,"given_up_at"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["payment_email_kind"],"last_error"?: string | null,"next_attempt_at"?: string | null,"payment_id": string,"sent_at"?: string | null
                  }
                  Update: {
                    "attempts"?: number,"claimed_at"?: string | null,"created_at"?: string,"given_up_at"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["payment_email_kind"],"last_error"?: string | null,"next_attempt_at"?: string | null,"payment_id"?: string,"sent_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_emails_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_webhook_events": {
                  Row: {
                    "error": string | null,"event": Json | null,"event_type": string,"id": string,"outcome": string | null,"payload": NonNullable<Json>,"processed_at": string | null,"provider_charge_id": string | null,"provider_event_id": string,"provider_plan_id": string | null,"received_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "error"?: string | null,"event"?: Json | null,"event_type": string,"id"?: string,"outcome"?: string | null,"payload": NonNullable<Json>,"processed_at"?: string | null,"provider_charge_id"?: string | null,"provider_event_id": string,"provider_plan_id"?: string | null,"received_at"?: string
                  }
                  Update: {
                    "error"?: string | null,"event"?: Json | null,"event_type"?: string,"id"?: string,"outcome"?: string | null,"payload"?: NonNullable<Json>,"processed_at"?: string | null,"provider_charge_id"?: string | null,"provider_event_id"?: string,"provider_plan_id"?: string | null,"received_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"payments": {
                  Row: {
                    "access_token": string,"amount": number | null,"base_amount": number,"created_at": string,"created_by": string | null,"due_at": string,"event_participant_id": string,"id": string,"installment_count": number | null,"kind": Database["public"]['Enums']["payment_kind"],"method": Database["public"]['Enums']["payment_method"] | null,"note": string | null,"paid_at": string | null,"provider_charge_id": string | null,"provider_checkout_url": string | null,"provider_customer_id": string | null,"provider_dashboard_ref": string | null,"provider_plan_id": string | null,"refund_amount": number | null,"refund_cancelled_amount": number | null,"refund_denial_reason": string | null,"refund_denied_at": string | null,"refund_pending_amount": number | null,"refund_requested_amount": number | null,"refund_requested_at": string | null,"refunded_at": string | null,"refunds_sync_attempted_at": string | null,"refunds_synced_at": string | null,"status": Database["public"]['Enums']["payment_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "access_token"?: string,"amount"?: number | null,"base_amount": number,"created_at"?: string,"created_by"?: string | null,"due_at": string,"event_participant_id": string,"id"?: string,"installment_count"?: number | null,"kind": Database["public"]['Enums']["payment_kind"],"method"?: Database["public"]['Enums']["payment_method"] | null,"note"?: string | null,"paid_at"?: string | null,"provider_charge_id"?: string | null,"provider_checkout_url"?: string | null,"provider_customer_id"?: string | null,"provider_dashboard_ref"?: string | null,"provider_plan_id"?: string | null,"refund_amount"?: number | null,"refund_cancelled_amount"?: number | null,"refund_denial_reason"?: string | null,"refund_denied_at"?: string | null,"refund_pending_amount"?: number | null,"refund_requested_amount"?: number | null,"refund_requested_at"?: string | null,"refunded_at"?: string | null,"refunds_sync_attempted_at"?: string | null,"refunds_synced_at"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"updated_at"?: string
                  }
                  Update: {
                    "access_token"?: string,"amount"?: number | null,"base_amount"?: number,"created_at"?: string,"created_by"?: string | null,"due_at"?: string,"event_participant_id"?: string,"id"?: string,"installment_count"?: number | null,"kind"?: Database["public"]['Enums']["payment_kind"],"method"?: Database["public"]['Enums']["payment_method"] | null,"note"?: string | null,"paid_at"?: string | null,"provider_charge_id"?: string | null,"provider_checkout_url"?: string | null,"provider_customer_id"?: string | null,"provider_dashboard_ref"?: string | null,"provider_plan_id"?: string | null,"refund_amount"?: number | null,"refund_cancelled_amount"?: number | null,"refund_denial_reason"?: string | null,"refund_denied_at"?: string | null,"refund_pending_amount"?: number | null,"refund_requested_amount"?: number | null,"refund_requested_at"?: string | null,"refunded_at"?: string | null,"refunds_sync_attempted_at"?: string | null,"refunds_synced_at"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_event_participant_id_fkey"
      columns: ["event_participant_id"]
isOneToOne: false
      referencedRelation: "event_participant_payments"
      referencedColumns: ["event_participant_id"]
    },{
      foreignKeyName: "payments_event_participant_id_fkey"
      columns: ["event_participant_id"]
isOneToOne: false
      referencedRelation: "event_participants"
      referencedColumns: ["id"]
    }
                  ]
                },"profile_merges": {
                  Row: {
                    "backup": NonNullable<Json>,"id": string,"merged_at": string,"report": NonNullable<Json>,"source_profile_id": string,"target_profile_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "backup": NonNullable<Json>,"id"?: string,"merged_at"?: string,"report": NonNullable<Json>,"source_profile_id": string,"target_profile_id": string
                  }
                  Update: {
                    "backup"?: NonNullable<Json>,"id"?: string,"merged_at"?: string,"report"?: NonNullable<Json>,"source_profile_id"?: string,"target_profile_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "approved_to_attend": Database["public"]['Enums']["approved_to_attend_enum"],"basic_data_filled": boolean,"became_veteran_date": string | null,"cpf": string | null,"cpf_exempt": boolean,"created_at": string,"date_of_birth": string | null,"email": string,"flag": Database["public"]['Enums']["profile_flag_enum"],"flag_notes": string | null,"full_name": string | null,"gender": (string)[] | null,"general_notes": string | null,"how_came_to_us": string | null,"id": string,"is_veteran": boolean | null,"non_monogamy_not_living": boolean,"non_monogamy_since": number | null,"orientation": (string)[] | null,"phone": number | null,"phone_is_international": boolean,"places_attended": (string)[] | null,"pronouns": (string)[] | null,"provider_customer_id": string | null,"race_color": (string)[] | null,"rg": string | null,"rg_issuer": string | null,"social_name": string | null,"user_id": string | null,"where_lives": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_to_attend"?: Database["public"]['Enums']["approved_to_attend_enum"],"basic_data_filled"?: boolean,"became_veteran_date"?: string | null,"cpf"?: string | null,"cpf_exempt"?: boolean,"created_at"?: string,"date_of_birth"?: string | null,"email": string,"flag"?: Database["public"]['Enums']["profile_flag_enum"],"flag_notes"?: string | null,"full_name"?: string | null,"gender"?: (string)[] | null,"general_notes"?: string | null,"how_came_to_us"?: string | null,"id"?: string,"is_veteran"?: boolean | null,"non_monogamy_not_living"?: boolean,"non_monogamy_since"?: number | null,"orientation"?: (string)[] | null,"phone"?: number | null,"phone_is_international"?: boolean,"places_attended"?: (string)[] | null,"pronouns"?: (string)[] | null,"provider_customer_id"?: string | null,"race_color"?: (string)[] | null,"rg"?: string | null,"rg_issuer"?: string | null,"social_name"?: string | null,"user_id"?: string | null,"where_lives"?: string | null
                  }
                  Update: {
                    "approved_to_attend"?: Database["public"]['Enums']["approved_to_attend_enum"],"basic_data_filled"?: boolean,"became_veteran_date"?: string | null,"cpf"?: string | null,"cpf_exempt"?: boolean,"created_at"?: string,"date_of_birth"?: string | null,"email"?: string,"flag"?: Database["public"]['Enums']["profile_flag_enum"],"flag_notes"?: string | null,"full_name"?: string | null,"gender"?: (string)[] | null,"general_notes"?: string | null,"how_came_to_us"?: string | null,"id"?: string,"is_veteran"?: boolean | null,"non_monogamy_not_living"?: boolean,"non_monogamy_since"?: number | null,"orientation"?: (string)[] | null,"phone"?: number | null,"phone_is_international"?: boolean,"places_attended"?: (string)[] | null,"pronouns"?: (string)[] | null,"provider_customer_id"?: string | null,"race_color"?: (string)[] | null,"rg"?: string | null,"rg_issuer"?: string | null,"social_name"?: string | null,"user_id"?: string | null,"where_lives"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"role_permissions": {
                  Row: {
                    "permission": Database["public"]['Enums']["app_permission"],"role": Database["public"]['Enums']["user_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "permission": Database["public"]['Enums']["app_permission"],"role": Database["public"]['Enums']["user_role"]
                  }
                  Update: {
                    "permission"?: Database["public"]['Enums']["app_permission"],"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Relationships: [
                    
                  ]
                },"signup_attempts": {
                  Row: {
                    "created_at": string,"id": number,"ip_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"ip_hash": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"ip_hash"?: string
                  }
                  Relationships: [
                    
                  ]
                },"survey_answers": {
                  Row: {
                    "answer_type": string,"choice_keys": (string)[] | null,"choice_labels": (string)[] | null,"comment": string | null,"discuss": boolean,"id": string,"position": number,"question_key": string,"question_text": string,"rating": number | null,"submission_id": string,"text_answer": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "answer_type": string,"choice_keys"?: (string)[] | null,"choice_labels"?: (string)[] | null,"comment"?: string | null,"discuss"?: boolean,"id"?: string,"position": number,"question_key": string,"question_text": string,"rating"?: number | null,"submission_id": string,"text_answer"?: string | null
                  }
                  Update: {
                    "answer_type"?: string,"choice_keys"?: (string)[] | null,"choice_labels"?: (string)[] | null,"comment"?: string | null,"discuss"?: boolean,"id"?: string,"position"?: number,"question_key"?: string,"question_text"?: string,"rating"?: number | null,"submission_id"?: string,"text_answer"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "survey_answers_submission_id_fkey"
      columns: ["submission_id"]
isOneToOne: false
      referencedRelation: "survey_submissions"
      referencedColumns: ["id"]
    }
                  ]
                },"survey_submissions": {
                  Row: {
                    "event_id": string,"id": string,"profile_id": string,"submitted_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "event_id": string,"id"?: string,"profile_id": string,"submitted_at"?: string
                  }
                  Update: {
                    "event_id"?: string,"id"?: string,"profile_id"?: string,"submitted_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "survey_submissions_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "survey_submissions_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"role_name": Database["public"]['Enums']["user_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role_name": Database["public"]['Enums']["user_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"role_name"?: Database["public"]['Enums']["user_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "event_participant_payments": {
                  Row: {
                    "active_payment_id": string | null,"current_status": Database["public"]['Enums']["payment_status"] | null,"event_participant_id": string,"has_paid": boolean | null,"net": number | null,"paid_gross": number | null,"refunded": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "add_user_role":
{ Args: { "p_role_name": string,"p_user_id": string }; Returns: undefined
                           },
"authorize":
{ Args: { "requested_permission": Database["public"]['Enums']["app_permission"] }; Returns: boolean
                           },
"get_admin_user_ids":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"get_applied_participants_count":
{ Args: { "event_id_input": string }; Returns: number
                           },
"get_counted_applied_participants_count":
{ Args: { "event_id_input": string }; Returns: number
                           },
"get_profile_with_roles":
{ Args: { "user_id_input": string }; Returns: {
              "basic_data_filled": boolean,"cpf": string,"cpf_exempt": boolean,"created_at": string,"date_of_birth": string,"email": string,"full_name": string,"gender": (string)[],"how_came_to_us": string,"id": string,"orientation": (string)[],"permissions": (string)[],"phone": number,"phone_is_international": boolean,"pronouns": (string)[],"race_color": (string)[],"rg": string,"rg_issuer": string,"roles": (string)[],"social_name": string,"where_lives": string
            }[]
                           },
"get_vault_secret":
{ Args: { "secret_name": string }; Returns: string
                           },
"merge_profiles":
{ Args: { "p_dry_run"?: boolean,"p_source": string,"p_target": string }; Returns: Json
                           },
"update_event_statuses_automatically":
{ Args: Record<PropertyKey, never>; Returns: Json
                           }
          }
          Enums: {
            "app_permission": "admin.panel"|"events.manage"|"participants.manage"|"profiles.manage"|"newsletter.manage"|"reports.read"|"events.apply_direct"|"notifications.receive_admin"|"events.apply_as_staff"|"participants.add_directly"|"payments.manage","application_status_enum": "pending"|"talking"|"sent_payment_data"|"paid"|"sent_rules"|"think_better"|"finalised","approved_to_attend_enum": "pending"|"approved"|"approved_with_reservations"|"rejected","attendance_status_enum": "pending"|"attended"|"not-attended"|"skipped"|"withdrew"|"not-selected","campaign_type": "opening"|"pre_opening","event_status": "Draft"|"Completed"|"Cancelled"|"Scheduled"|"Registration Closed"|"Registration Open","event_type_enum": "regular"|"bdsm","feedback_participation_enum": "never"|"once"|"more_than_once","feedback_status_enum": "new"|"in_progress"|"resolved","payment_email_kind": "link"|"confirmation"|"refund","payment_kind": "online"|"manual","payment_method": "pix"|"credit_card"|"cash"|"transfer"|"other","payment_status": "pending"|"awaiting_payment"|"paid"|"expired"|"cancelled"|"refunded"|"partially_refunded","profile_flag_enum": "none"|"yellow"|"red"|"gray","spot_type": "regular"|"social"|"staff","user_role": "admin"|"staff"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "app_permission": ["admin.panel", "events.manage", "participants.manage", "profiles.manage", "newsletter.manage", "reports.read", "events.apply_direct", "notifications.receive_admin", "events.apply_as_staff", "participants.add_directly", "payments.manage"],"application_status_enum": ["pending", "talking", "sent_payment_data", "paid", "sent_rules", "think_better", "finalised"],"approved_to_attend_enum": ["pending", "approved", "approved_with_reservations", "rejected"],"attendance_status_enum": ["pending", "attended", "not-attended", "skipped", "withdrew", "not-selected"],"campaign_type": ["opening", "pre_opening"],"event_status": ["Draft", "Completed", "Cancelled", "Scheduled", "Registration Closed", "Registration Open"],"event_type_enum": ["regular", "bdsm"],"feedback_participation_enum": ["never", "once", "more_than_once"],"feedback_status_enum": ["new", "in_progress", "resolved"],"payment_email_kind": ["link", "confirmation", "refund"],"payment_kind": ["online", "manual"],"payment_method": ["pix", "credit_card", "cash", "transfer", "other"],"payment_status": ["pending", "awaiting_payment", "paid", "expired", "cancelled", "refunded", "partially_refunded"],"profile_flag_enum": ["none", "yellow", "red", "gray"],"spot_type": ["regular", "social", "staff"],"user_role": ["admin", "staff"]
          }
        }
} as const
