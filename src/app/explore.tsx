import { useState } from 'react';

import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import MealCard from '../components/MealCard';
import { type MealCategory } from '../data/meals';
import { useGetMealsQuery } from '../services/api';
import { useRouter } from 'expo-router';
import { COLORS } from '../../constants/theme';

const categories = ['All', 'Breakfast', 'Lunch', 'Dinner', 'Snacks'] as const;

type CategoryFilter = 'All' | MealCategory;

export default function ExploreScreen() {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('All');
  const router=useRouter();
  // The server already filters by search + category (FTS); trust its results
  // rather than re-filtering on the client (which hid valid FTS matches).
  const { data: filteredMeals = [], isLoading, isError, isFetching, refetch } =
    useGetMealsQuery({ search, category: selectedCategory === 'All' ? undefined : selectedCategory });
  const loadingResults = isLoading || isFetching;

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* HEADER */}
      <Text style={styles.title}>Explore Meals</Text>

      <Text style={styles.subtitle}>Discover delicious meals for your health journey.</Text>
      <Pressable style={styles.createButton} onPress={()=>router.push('/create-meal')}><Ionicons name="add-circle-outline" size={20} color={COLORS.onPrimary}/><Text style={styles.createButtonText}>Create a custom meal</Text></Pressable>

      {/* SEARCH BAR */}
      <View style={styles.searchContainer}>
        <Ionicons name="search-outline" size={22} color={COLORS.textTertiary} />

        <TextInput
          style={styles.searchInput}
          placeholder="Search meals..."
          placeholderTextColor={COLORS.placeholder}
          value={search}
          onChangeText={setSearch}
        />

        {search.length > 0 && (
          <Pressable onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={22} color={COLORS.textTertiary} />
          </Pressable>
        )}
      </View>

      {/* CATEGORY FILTERS */}
      <Text style={styles.categoryTitle}>Categories</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryContainer}
      >
        {categories.map((category) => {
          const isSelected = selectedCategory === category;

          return (
            <Pressable
              key={category}
              style={[styles.categoryButton, isSelected && styles.selectedCategory]}
              onPress={() => setSelectedCategory(category)}
            >
              <Text style={[styles.categoryText, isSelected && styles.selectedCategoryText]}>
                {category}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* RESULT COUNT */}
      <Text style={styles.resultCount}>{loadingResults ? 'Searching…' : `${filteredMeals.length} meal(s) found`}</Text>

      {/* MEAL RESULTS */}
      {loadingResults ? (
        <View style={styles.emptyContainer}>
          <ActivityIndicator color={COLORS.primary} />
          <Text style={styles.emptyText}>Loading meals…</Text>
        </View>
      ) : isError ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="cloud-offline-outline" size={50} color={COLORS.iconMuted} />
          <Text style={styles.emptyTitle}>Couldn’t load meals</Text>
          <Pressable style={styles.resetButton} onPress={() => void refetch()}>
            <Text style={styles.resetButtonText}>Try again</Text>
          </Pressable>
        </View>
      ) : filteredMeals.length > 0 ? (
        filteredMeals.map((meal) => <MealCard key={meal.id} meal={meal} />)
      ) : (
        <View style={styles.emptyContainer}>
          <Ionicons name="search-outline" size={50} color={COLORS.iconMuted} />

          <Text style={styles.emptyTitle}>No meals found</Text>

          <Text style={styles.emptyText}>Try another search or category.</Text>

          <Pressable
            style={styles.resetButton}
            onPress={() => {
              setSearch('');
              setSelectedCategory('All');
            }}
          >
            <Text style={styles.resetButtonText}>Reset filters</Text>
          </Pressable>
        </View>
      )}

      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.pageBackground,
    paddingHorizontal: 20,
  },

  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.textStrong,
    marginTop: 55,
  },

  subtitle: {
    fontSize: 14,
    color: COLORS.textTertiary,
    marginTop: 8,
    marginBottom: 25,
  },

  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingHorizontal: 15,
    height: 55,
    borderWidth: 1,
    borderColor: COLORS.searchBorder,
  },
  createButton:{backgroundColor:COLORS.primary,borderRadius:12,padding:13,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,marginBottom:16},
  createButtonText:{color:COLORS.onPrimary,fontWeight:'700'},

  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15,
    color: COLORS.searchText,
  },

  categoryTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textStrong,
    marginTop: 25,
    marginBottom: 12,
  },

  categoryContainer: {
    gap: 10,
    paddingRight: 20,
  },

  categoryButton: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 25,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.inputBorder,
  },

  selectedCategory: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },

  categoryText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMedium,
  },

  selectedCategoryText: {
    color: COLORS.onPrimary,
  },

  resultCount: {
    fontSize: 13,
    color: COLORS.textTertiary,
    marginTop: 22,
    marginBottom: 15,
  },

  emptyContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    marginTop: 15,
  },

  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textStrong,
    marginTop: 15,
  },

  emptyText: {
    fontSize: 14,
    color: COLORS.textTertiary,
    textAlign: 'center',
    marginTop: 8,
  },

  resetButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 20,
  },

  resetButtonText: {
    color: COLORS.onPrimary,
    fontWeight: '700',
  },
});
