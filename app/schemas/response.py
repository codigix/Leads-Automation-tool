from pydantic import BaseModel


class ContactPerson(BaseModel):
    name: str
    role: str | None = None


class PhoneEntry(BaseModel):
    number: str
    source: str
    source_url: str | None = None


class EmailEntry(BaseModel):
    email: str
    source: str
    source_url: str | None = None


class Review(BaseModel):
    reviewer_name: str | None = None
    rating: float | None = None
    review_text: str
    review_date: str | None = None
    review_url: str | None = None


class Website(BaseModel):
    has_website: bool
    url: str | None = None
    domain: str | None = None
    domain_age_years: float | None = None
    domain_registered_on: str | None = None


class GoogleBusiness(BaseModel):
    rating: float | None = None
    total_reviews: int | None = None
    google_maps_url: str | None = None
    top_reviews: list[Review] = []


class OnlinePresence(BaseModel):
    has_website: bool
    has_email: bool
    has_phone: bool


class Verification(BaseModel):
    google_places: bool
    justdial_status: str | None = None
    contact_sources: list[str] = []


class LeadFilter(BaseModel):
    filter: str
    matched: bool


class BusinessResponse(BaseModel):
    business_id: str | None = None
    business_name: str | None = None
    business_category: str | None = None
    business_description: str | None = None
    products_services: list[str] | None = None

    address: str | None = None
    city: str | None = None
    state: str | None = None
    pincode: str | None = None

    phone_numbers: list[PhoneEntry] = []
    whatsapp_numbers: list[PhoneEntry] = []
    emails: list[EmailEntry] = []
    contact_person: ContactPerson | None = None

    website: Website
    google_business: GoogleBusiness
    online_presence: OnlinePresence
    verification: Verification
    lead_filter: LeadFilter | None = None


class BusinessListResponse(BaseModel):
    results: list[BusinessResponse]


class EmailScrapeResponse(BaseModel):
    business_id: str | None = None
    business_name: str | None = None
    website: str
    emails: list[EmailEntry] = []
    phone_numbers: list[PhoneEntry] = []
    total_emails_found: int
    total_phones_found: int
    scrape_status: str
