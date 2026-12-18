import { Injectable } from '@angular/core';
import {
  ExploreAmenityKey,
  ExploreFilterState,
  ExploreProperty,
  ExplorePropertyType,
  USD_TO_EGP_RATE,
} from '../models/explore-property.model';
import { AmenityDto, LocationNode, PropertySummaryDto, PropertyTypeDto } from '../models/property-browse.model';

/**
 * Pure, deterministic filtering, sorting, and API-to-view-model mapping for the Explore page.
 */
@Injectable({ providedIn: 'root' })
export class ExploreFilterService {
  normalizeToEgp(property: Pick<ExploreProperty, 'price' | 'currency'>): number {
    return property.currency === 'USD' ? property.price * USD_TO_EGP_RATE : property.price;
  }

  filterAndSort(
    properties: readonly ExploreProperty[],
    state: ExploreFilterState,
    favoriteIds: ReadonlySet<number> = new Set<number>(),
  ): ExploreProperty[] {
    const query = state.query.trim().toLowerCase();
    const minVal = state.minPrice ? Number(state.minPrice) : null;
    const maxVal = state.maxPrice ? Number(state.maxPrice) : null;
    const selectedTypes = new Set(state.types);

    const filtered = properties.filter((p) => {
      if (state.savedOnly && !favoriteIds.has(p.id)) {
        return false;
      }
      if (!state.savedOnly && p.purpose !== state.purpose) {
        return false;
      }
      if (state.category !== 'all' && p.type !== state.category) {
        return false;
      }
      if (selectedTypes.size > 0 && !selectedTypes.has(p.type)) {
        return false;
      }
      if (p.bedrooms < state.minBedrooms) {
        return false;
      }
      if (state.amenities.length > 0 && !state.amenities.every((a) => p.amenities.includes(a))) {
        return false;
      }
      if (state.governorate && p.governorate.toLowerCase() !== state.governorate.toLowerCase()) {
        return false;
      }
      if (state.district && p.district.toLowerCase() !== state.district.toLowerCase()) {
        return false;
      }
      if (state.currency !== 'any' && p.currency !== state.currency) {
        return false;
      }
      if (minVal !== null && Number.isFinite(minVal) && p.price < minVal) {
        return false;
      }
      if (maxVal !== null && Number.isFinite(maxVal) && p.price > maxVal) {
        return false;
      }
      if (query) {
        const haystacks = [p.titleEn, p.titleAr, p.locationEn, p.locationAr, p.governorate, p.district];
        const matched = haystacks.some((s) => s.toLowerCase().includes(query));
        if (!matched) {
          return false;
        }
      }
      return true;
    });

    const result = [...filtered];
    if (state.sort === 'low') {
      result.sort((a, b) => this.normalizeToEgp(a) - this.normalizeToEgp(b));
    } else if (state.sort === 'high') {
      result.sort((a, b) => this.normalizeToEgp(b) - this.normalizeToEgp(a));
    } else if (state.sort === 'area') {
      result.sort((a, b) => b.areaSqm - a.areaSqm);
    }
    return result;
  }

  activeDrawerFilterCount(state: Pick<ExploreFilterState, 'types' | 'minBedrooms' | 'amenities'>): number {
    return state.types.length + (state.minBedrooms > 0 ? 1 : 0) + state.amenities.length;
  }

  mapApiProperty(
    dto: PropertySummaryDto,
    locations: readonly LocationNode[],
    propertyTypes: readonly PropertyTypeDto[],
    amenities: readonly AmenityDto[],
  ): ExploreProperty {
    const typeName = this.resolvePropertyType(dto.propertyTypeId, propertyTypes);
    const loc = this.resolveLocationHierarchy(dto.locationId, locations);
    const amenityKeys = this.resolveAmenityKeys(dto.amenityIds ?? [], amenities);

    return {
      id: dto.id,
      imageUrl: dto.thumbnailUrl ?? null,
      purpose: dto.purpose === 'SALE' ? 'sale' : 'rent',
      type: typeName,
      featured: false,
      verified: dto.status === 'PUBLISHED',
      price: Number(dto.price),
      currency: dto.currency,
      governorate: loc.governorateEn,
      district: loc.districtEn,
      titleEn: dto.title,
      titleAr: dto.title,
      locationEn: loc.labelEn,
      locationAr: loc.labelAr,
      bedrooms: dto.bedrooms,
      bathrooms: dto.bathrooms,
      areaSqm: Number(dto.areaSqm),
      amenities: amenityKeys,
      createdAt: dto.createdAt,
    };
  }

  private resolvePropertyType(
    typeId: number,
    propertyTypes: readonly PropertyTypeDto[],
  ): ExplorePropertyType {
    const found = propertyTypes.find((t) => t.id === typeId);
    const raw = (found?.nameEn ?? found?.code ?? '').toLowerCase();
    if (raw.includes('villa')) return 'Villa';
    if (raw.includes('duplex')) return 'Duplex';
    if (raw.includes('studio')) return 'Studio';
    if (raw.includes('townhouse')) return 'Townhouse';
    if (raw.includes('office')) return 'Office';
    return 'Apartment';
  }

  private resolveLocationHierarchy(
    locationId: number,
    locations: readonly LocationNode[],
  ): { governorateEn: string; districtEn: string; labelEn: string; labelAr: string } {
    const byId = new Map(locations.map((l) => [l.id, l]));
    const leaf = byId.get(locationId);
    if (!leaf) {
      return { governorateEn: '', districtEn: '', labelEn: '', labelAr: '' };
    }
    const chain: LocationNode[] = [];
    let cur: LocationNode | undefined = leaf;
    while (cur) {
      chain.unshift(cur);
      cur = cur.parentId != null ? byId.get(cur.parentId) : undefined;
    }
    const gov = chain.find((n) => n.type === 'GOVERNORATE') ?? chain[0];
    const dist =
      chain.find((n) => n.type === 'DISTRICT') ??
      chain.find((n) => n.type === 'CITY') ??
      chain[chain.length - 1];
    const parent = leaf.parentId != null ? byId.get(leaf.parentId) : undefined;
    const labelEn = parent ? `${parent.nameEn} • ${leaf.nameEn}` : leaf.nameEn;
    const labelAr = parent ? `${parent.nameAr} • ${leaf.nameAr}` : leaf.nameAr;

    return {
      governorateEn: gov?.nameEn ?? '',
      districtEn: dist?.nameEn ?? '',
      labelEn,
      labelAr,
    };
  }

  private resolveAmenityKeys(
    ids: readonly number[],
    amenities: readonly AmenityDto[],
  ): ExploreAmenityKey[] {
    const keys: ExploreAmenityKey[] = [];
    for (const id of ids) {
      const dto = amenities.find((a) => a.id === id);
      const name = (dto?.nameEn ?? '').toLowerCase();
      if (name.includes('air') || name.includes('ac')) keys.push('ac');
      else if (name.includes('balcony')) keys.push('balcony');
      else if (name.includes('elevator')) keys.push('elevator');
      else if (name.includes('parking') || name.includes('garage')) keys.push('parking');
      else if (name.includes('security')) keys.push('security');
      else if (name.includes('pool')) keys.push('pool');
      else if (name.includes('garden')) keys.push('garden');
      else if (name.includes('furnish')) keys.push('furnished');
    }
    return keys;
  }
}
